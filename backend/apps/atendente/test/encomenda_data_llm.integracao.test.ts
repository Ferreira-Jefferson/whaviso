// Data da encomenda em texto livre: o leitor determinístico lê dia da semana e mês por extenso. O que ele
// não entende vai à LLM (mockada, saída estruturada) e o cliente confirma a data ANTES de ela valer.
// Falha da LLM nunca grava data: o fluxo repete a pergunta. Motor real, banco real, LLM falsa.
import { afterAll, afterEach, describe, expect, it } from 'vitest'
import { falha, ok } from '@whaviso/shared/clientes'
import { criarLogger } from '@whaviso/shared/logger'
import { criarPixDecifra, criarRegistry, processarProximaMensagem, type DepsMotor, type LlmMotor } from '../src/modules/motor_fluxo'
import { CODIGO } from '../src/shared/llm_client'
import {
  bancoAcessivel, contexto, fecharPools, inserirEntrada, lerEnvios, limpar, MASTER_KEY, poolAtendente, poolSuper, semear,
  type Cenario,
} from './db'

const online = await bancoAcessivel()
const logger = criarLogger('atendente-teste', 'silent')
const registry = criarRegistry()
const pixDecifra = criarPixDecifra(MASTER_KEY)
const AGORA = new Date('2026-12-16T15:00:00Z') // quarta, 12:00 em São Paulo

const cenarios: string[] = []
afterEach(async () => {
  while (cenarios.length) await limpar(cenarios.pop()!)
})
afterAll(fecharPools)

type Saida = { data: string | null; hora: string | null } | 'falha'

function llmFalsa(saida: Saida): { llm: LlmMotor; chamadas: () => number } {
  let n = 0
  const llm = {
    harness: {
      servico: {
        async completarEstruturado() {
          n += 1
          if (saida === 'falha') return falha({ codigo: CODIGO.indisponivel, mensagem: 'sem chave' })
          return ok({ dados: saida, resposta: {} })
        },
      },
      registro: { specs: () => [], efeitoDe: () => undefined, executar: async () => ({ ok: false as const, erro: { codigo: 'x', mensagem: 'x' } }) },
      repo: { lerLoja: async () => ({ suspensa: false, ativo: true }), ultimasSaidasIa: async () => [], historicoRecente: async () => [] },
      logger,
      exec: poolAtendente,
    },
    selar: (v: { loja_id: string; cliente_id: string; conversa_id: string }) => v,
  } as unknown as LlmMotor
  return { llm, chamadas: () => n }
}

async function turno(c: Cenario, llm: LlmMotor | undefined, tipo: 'texto' | 'interativo', conteudo: string) {
  await inserirEntrada(c, tipo, conteudo)
  const deps: DepsMotor = { pool: poolAtendente, logger, registry, conversaId: c.conversaId, pixDecifra, mapas: null, agora: () => AGORA, ...(llm ? { llm } : {}) }
  expect(await processarProximaMensagem(deps)).toBe('processada')
}

async function ultimaResposta(c: Cenario): Promise<string> {
  const envios = await lerEnvios(c.conversaId)
  const p = envios.at(-1)!.payload as { texto?: string; corpo?: string }
  return p.texto ?? p.corpo ?? JSON.stringify(p)
}

/** Monta o carrinho, confirma e escolhe "Encomenda": para na pergunta da data. */
async function ateAData(c: Cenario) {
  for (const t of ['oi', '1', '1', '1', '0']) await turno(c, undefined, 'texto', t)
  await turno(c, undefined, 'interativo', 'conf:ok')
  await turno(c, undefined, 'interativo', 'enc:data')
}

/** Todas as mensagens enviadas na conversa, juntas (um turno pode mandar mais de uma). */
async function tudo(c: Cenario): Promise<string> {
  const envios = await lerEnvios(c.conversaId)
  return envios.map((e) => JSON.stringify(e.payload)).join('\n')
}

const estado = async (c: Cenario) => contexto(c.conversaId)

describe.skipIf(!online)('atendente: data da encomenda lida pela LLM', { timeout: 30_000 }, () => {
  async function novo() {
    const c = await semear()
    cenarios.push(c.contaId)
    await poolSuper.query(
      `insert into public.agendamento_config (loja_id, modo, antecedencia_min_horas, sinal_percentual)
       values ($1, 'desligado', 48, null)
       on conflict (loja_id) do update set antecedencia_min_horas = 48, sinal_percentual = null`,
      [c.lojaId],
    )
    await ateAData(c)
    return c
  }

  it('dia da semana e mês por extenso são lidos sem LLM', async () => {
    const c = await novo()
    const { llm, chamadas } = llmFalsa({ data: '2026-01-01', hora: '10:00' })
    await turno(c, llm, 'texto', 'sábado às 15h')
    expect(await tudo(c)).toContain('Combinado: encomenda para 19/12 às 15h')
    expect(chamadas()).toBe(0)
    expect((await estado(c))['agendado_para']).toBe('2026-12-19T18:00:00.000Z')
  })

  it('a LLM lê a data, o cliente confirma e só então a data vale', async () => {
    const c = await novo()
    const { llm, chamadas } = llmFalsa({ data: '2026-12-26', hora: '15:00' })
    await turno(c, llm, 'texto', 'daqui a uns 10 dias, pras 3 da tarde')
    expect(chamadas()).toBe(1)
    expect(await ultimaResposta(c)).toContain('sábado, 26/12 às 15h')
    expect((await estado(c))['aguardando']).toBe('encomenda_data_ok')
    await turno(c, llm, 'interativo', 'enc:data_ok')
    expect(await ultimaResposta(c)).toContain('último endereço')
    const e = await estado(c)
    expect(e['aguardando']).toBeNull()
    expect(e['agendado_para']).toBe('2026-12-26T18:00:00.000Z')
  })

  it('"sim" em texto também confirma e "não" pede a data de novo', async () => {
    const c = await novo()
    const { llm } = llmFalsa({ data: '2026-12-26', hora: '15:00' })
    await turno(c, llm, 'texto', 'daqui a uns 10 dias, pras 3 da tarde')
    await turno(c, undefined, 'texto', 'não')
    expect((await estado(c))['aguardando']).toBe('encomenda_data')
    expect((await estado(c))['agendado_para']).toBeNull()
    await turno(c, llm, 'texto', 'daqui a uns 10 dias, pras 3 da tarde')
    await turno(c, undefined, 'texto', 'sim')
    expect((await estado(c))['agendado_para']).toBe('2026-12-26T18:00:00.000Z')
  })

  it('data da LLM antes da antecedência é recusada sem pedir confirmação', async () => {
    const c = await novo()
    const { llm } = llmFalsa({ data: '2026-12-17', hora: '10:00' })
    await turno(c, llm, 'texto', 'amanhã de manhã, pelas dez')
    const r = await ultimaResposta(c)
    expect(r).toContain('2 dias de antecedência')
    expect((await estado(c))['aguardando']).toBe('encomenda_data')
    expect((await estado(c))['agendado_para']).toBeNull()
  })

  it('sem chave de LLM repete a pergunta e não grava data', async () => {
    const c = await novo()
    await turno(c, undefined, 'texto', 'semana que vem de tarde')
    expect(await ultimaResposta(c)).toContain('Não entendi a data')
    expect((await estado(c))['agendado_para']).toBeNull()
  })

  it('LLM sem hora ou com falha repete a pergunta e não grava data', async () => {
    const c = await novo()
    await turno(c, llmFalsa({ data: '2026-12-26', hora: null }).llm, 'texto', 'lá pelo fim do mês')
    expect(await ultimaResposta(c)).toContain('Para qual dia e horário')
    await turno(c, llmFalsa('falha').llm, 'texto', 'semana que vem de tarde')
    expect(await ultimaResposta(c)).toContain('Não entendi a data')
    expect((await estado(c))['agendado_para']).toBeNull()
  })
})
