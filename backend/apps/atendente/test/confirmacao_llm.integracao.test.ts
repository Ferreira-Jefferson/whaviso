// Confirmação do pedido em texto livre: a lista fechada resolve o simples; o resto vai à LLM (mockada),
// que classifica a intenção. Motor real, banco real, LLM falsa. Falha da LLM nunca confirma o pedido.
import { afterAll, afterEach, describe, expect, it } from 'vitest'
import { falha, ok } from '@whaviso/shared/clientes'
import { criarLogger } from '@whaviso/shared/logger'
import { criarPixDecifra, criarRegistry, processarProximaMensagem, type DepsMotor, type LlmMotor } from '../src/modules/motor_fluxo'
import { CODIGO } from '../src/shared/llm_client'
import {
  bancoAcessivel, contexto, fecharPools, inserirEntrada, lerEnvios, limpar, MASTER_KEY, poolAtendente, semear, statusConversa,
  type Cenario,
} from './db'

const online = await bancoAcessivel()
const logger = criarLogger('atendente-teste', 'silent')
const registry = criarRegistry()
const pixDecifra = criarPixDecifra(MASTER_KEY)

const cenarios: string[] = []
afterEach(async () => {
  while (cenarios.length) await limpar(cenarios.pop()!)
})
afterAll(fecharPools)

type Intencao = 'confirmar' | 'cancelar' | 'alterar' | 'duvida' | 'indefinido' | 'falha'

/** LLM falsa: a classificação devolve `intencao`; o harness responde `respostaHarness`. */
function llmFalsa(intencao: Intencao, respostaHarness = 'Em média 40 minutos.'): { llm: LlmMotor; chamadas: () => number } {
  let n = 0
  const llm = {
    harness: {
      servico: {
        async completarEstruturado() {
          n += 1
          if (intencao === 'falha') return falha({ codigo: CODIGO.indisponivel, mensagem: 'sem chave' })
          return ok({ dados: { intencao }, resposta: {} })
        },
        async completar() {
          return ok({
            texto: JSON.stringify({ resposta: respostaHarness, confianca: 0.9 }),
            chamadasFerramenta: [],
            modelo: 'falso',
            uso: { tokensIn: 1, tokensOut: 1, custoEstimadoCentavos: 0 },
          })
        },
      },
      registro: { specs: () => [], efeitoDe: () => undefined, executar: async () => ({ ok: false as const, erro: { codigo: 'x', mensagem: 'x' } }) },
      repo: {
        lerLoja: async () => ({ suspensa: false, ativo: true }),
        ultimasSaidasIa: async () => [],
        historicoRecente: async () => [],
      },
      logger,
      exec: poolAtendente,
    },
    selar: (v: { loja_id: string; cliente_id: string; conversa_id: string }) => v,
  } as unknown as LlmMotor
  return { llm, chamadas: () => n }
}

async function turno(c: Cenario, llm: LlmMotor | undefined, tipo: 'texto' | 'interativo', conteudo: string) {
  await inserirEntrada(c, tipo, conteudo)
  const deps: DepsMotor = { pool: poolAtendente, logger, registry, conversaId: c.conversaId, pixDecifra, mapas: null, ...(llm ? { llm } : {}) }
  expect(await processarProximaMensagem(deps)).toBe('processada')
}

async function ultimaResposta(c: Cenario): Promise<string> {
  const envios = await lerEnvios(c.conversaId)
  const p = envios.at(-1)!.payload as { texto?: string; corpo?: string }
  return p.texto ?? p.corpo ?? JSON.stringify(p)
}

/** Monta o carrinho (Burger pequeno) e para na pergunta de confirmação. */
async function ateConfirmar(c: Cenario) {
  for (const t of ['oi', '1', '1', '1', '0']) await turno(c, undefined, 'texto', t)
}

const etapa = async (c: Cenario) => (await contexto(c.conversaId))['etapa']

describe.skipIf(!online)('atendente: confirmação em texto com LLM', () => {
  async function novo() {
    const c = await semear()
    cenarios.push(c.contaId)
    await ateConfirmar(c)
    expect(await etapa(c)).toBe('confirmar')
    return c
  }

  it.each(['pode mandar sim, estou com fome', 'cofirmo'])('"%s" confirma quando a LLM classifica confirmar', async (frase) => {
    const c = await novo()
    const { llm, chamadas } = llmFalsa('confirmar')
    await turno(c, llm, 'texto', frase)
    expect(chamadas()).toBe(1)
    expect(await etapa(c)).not.toBe('confirmar')
  })

  it.each(['SIM!', 'simm'])('resposta "%s" da lista fechada (casador tolera letra repetida) não chama a LLM', async (frase) => {
    const c = await novo()
    const { llm, chamadas } = llmFalsa('confirmar')
    await turno(c, llm, 'texto', frase)
    expect(chamadas()).toBe(0)
    expect(await etapa(c)).not.toBe('confirmar')
  })

  it('cancelar encerra a conversa', async () => {
    const c = await novo()
    await turno(c, llmFalsa('cancelar').llm, 'texto', 'deixa pra lá, não quero mais')
    expect(await ultimaResposta(c)).toContain('cancelado')
    expect(await statusConversa(c.conversaId)).not.toBe('ia')
  })

  it.each([['duvida', 'quanto tempo demora?'], ['alterar', 'troca a coca por guaraná']] as const)(
    '%s responde pela LLM e repete a confirmação',
    async (intencao, frase) => {
      const c = await novo()
      await turno(c, llmFalsa(intencao, 'Posso ajudar com isso.').llm, 'texto', frase)
      const envios = (await lerEnvios(c.conversaId)).map((e) => JSON.stringify(e.payload))
      expect(envios.some((e) => e.includes('Posso ajudar com isso.'))).toBe(true)
      expect(await ultimaResposta(c)).toContain('Posso confirmar o pedido?')
      expect(await etapa(c)).toBe('confirmar')
    },
  )

  it.each(['indefinido', 'falha'] as const)('%s repete a pergunta e não confirma', async (intencao) => {
    const c = await novo()
    await turno(c, llmFalsa(intencao).llm, 'texto', 'sei lá')
    expect(await ultimaResposta(c)).toContain('Posso confirmar o pedido?')
    expect(await etapa(c)).toBe('confirmar')
  })

  it('sem LLM injetada repete a pergunta (comportamento anterior)', async () => {
    const c = await novo()
    await turno(c, undefined, 'texto', 'pode mandar sim, estou com fome')
    expect(await ultimaResposta(c)).toContain('Posso confirmar o pedido?')
    expect(await etapa(c)).toBe('confirmar')
  })
})
