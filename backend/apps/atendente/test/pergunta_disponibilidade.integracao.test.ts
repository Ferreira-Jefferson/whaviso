// V6 (Patrícia, pedido_whatsapp): o cliente pergunta "tem bolo hoje?" e a IA responde. A fronteira é o
// LLM: aqui ele é um falso com roteiro (nunca chama a rede), e o resto é real: o harness, o registry de
// tools e o banco. Prova que a resposta nasce do dado ao vivo da loja (esgotado e dia da semana), que a
// ferramenta não mistura lojas e que a loja de bolo por encomenda não vende "hoje" o que só faz no sábado.
// O que só a produção prova: o modelo real escolhendo a ferramenta certa e escrevendo a resposta.
import { afterAll, describe, expect, it } from 'vitest'
import { falha, ok, type MensagemLlm, type RespostaCompletar } from '@whaviso/shared/clientes'
import type { ConversaCtx } from '@whaviso/shared/contracts'
import { criarLogger } from '@whaviso/shared/logger'
import { Writable } from 'node:stream'
import { criarRepoHarness, rodarTurno, type DepsHarness } from '../src/shared/harness'
import type { ServicoLlm } from '../src/shared/llm_client'
import { criarRegistroTools, ferramentasPadrao } from '../src/modules/tools'
import { dentroDaProgramacao } from '../src/shared/programacao'
import { bancoAcessivel, esgotarItem, fecharPools, limpar, poolAtendente, poolSuper, semear, type Cenario } from './db'

const online = await bancoAcessivel()

// 19/12/2026 é sábado; 14/12/2026 é segunda. 15:00 UTC = 12:00 em São Paulo.
const SABADO = new Date('2026-12-19T15:00:00Z')
const SEGUNDA = new Date('2026-12-14T15:00:00Z')
const SO_SABADO = { janelas: [{ dias: [6], inicio: '00:00', fim: '23:59' }] }

const cenarios: Cenario[] = []
afterAll(async () => {
  for (const c of cenarios) await limpar(c.contaId)
  await fecharPools()
})

describe('programação por dia (sem banco)', () => {
  it('sábado de dia vale; segunda não; sem programação vale sempre; forma inválida não bloqueia', () => {
    expect(dentroDaProgramacao(SO_SABADO, SABADO)).toBe(true)
    expect(dentroDaProgramacao(SO_SABADO, SEGUNDA)).toBe(false)
    expect(dentroDaProgramacao(null, SEGUNDA)).toBe(true)
    expect(dentroDaProgramacao({ lixo: 1 }, SEGUNDA)).toBe(true)
    // 00:30 de domingo em SP ainda pertence à janela que cruza a meia-noite aberta no sábado.
    const noite = { janelas: [{ dias: [6], inicio: '18:00', fim: '02:00' }] }
    expect(dentroDaProgramacao(noite, new Date('2026-12-20T03:30:00Z'))).toBe(true)
    // O dia é o de São Paulo, não o de UTC: sábado 22:00 em SP já é domingo em UTC.
    expect(dentroDaProgramacao(SO_SABADO, new Date('2026-12-20T01:00:00Z'))).toBe(true)
  })
})

describe.skipIf(!online)('"tem bolo hoje?" com a ferramenta de cardápio e o harness reais', () => {
  async function loja(): Promise<{ c: Cenario; ctx: ConversaCtx; categoria: string }> {
    const c = await semear()
    cenarios.push(c)
    const categoria = (await poolSuper.query(
      "insert into public.categorias (loja_id, nome) values ($1, 'Bolos') returning id", [c.lojaId],
    )).rows[0].id as string
    const ctx: ConversaCtx = Object.freeze({ loja_id: c.lojaId, cliente_id: c.clienteId, conversa_id: c.conversaId })
    return { c, ctx, categoria }
  }
  const bolo = async (lojaId: string, categoria: string, nome: string, extra: { programacao?: unknown } = {}) =>
    (await poolSuper.query(
      'insert into public.itens (loja_id, categoria_id, nome, preco_centavos, programacao) values ($1,$2,$3,$4,$5) returning id',
      [lojaId, categoria, nome, 12000, extra.programacao === undefined ? null : JSON.stringify(extra.programacao)],
    )).rows[0].id as string

  /** LLM falso com roteiro: 1ª chamada pede cardapio_buscar('bolo'); 2ª responde pelo que a ferramenta devolveu. */
  function llmFalso() {
    const chamadas: MensagemLlm[][] = []
    const servico = {
      async completar(e: { mensagens: MensagemLlm[] }) {
        chamadas.push([...e.mensagens])
        if (chamadas.length === 1) {
          const r: RespostaCompletar = {
            texto: '', modelo: 'm', uso: { tokensIn: 5, tokensOut: 5, custoEstimadoCentavos: 0 },
            chamadasFerramenta: [{ id: 'c1', nome: 'cardapio_buscar', argumentos: { consulta: 'bolo' } }],
          }
          return ok(r)
        }
        const resultado = e.mensagens.at(-1)!.conteudo
        const itens = JSON.parse(resultado.slice(resultado.indexOf('{'), resultado.lastIndexOf('}') + 1)) as {
          itens: Array<{ nome: string; disponivel: boolean; indisponivel_motivo?: string }>
        }
        const livres = itens.itens.filter((i) => i.disponivel).map((i) => i.nome)
        const resposta = livres.length > 0
          ? `Temos sim: ${livres.join(', ')}. Quer pedir?`
          : itens.itens.length > 0
            ? `Hoje não temos ${itens.itens.map((i) => i.nome).join(', ')} (${itens.itens[0]!.indisponivel_motivo}).`
            : 'Não encontrei bolo no cardápio.'
        return ok({
          texto: JSON.stringify({ resposta, confianca: 0.9, precisa_humano: false }), chamadasFerramenta: [], modelo: 'm',
          uso: { tokensIn: 5, tokensOut: 5, custoEstimadoCentavos: 0 },
        } satisfies RespostaCompletar)
      },
    } as unknown as ServicoLlm
    return { servico, chamadas }
  }

  const texto = (r: { tipo: string }): string | undefined =>
    r.tipo === 'resposta' ? (r as unknown as { resposta: { mensagens: Array<{ texto: string }> } }).resposta.mensagens[0]?.texto : undefined

  async function perguntar(ctx: ConversaCtx, agora: Date) {
    const f = llmFalso()
    const registro = criarRegistroTools(ferramentasPadrao({ exec: poolAtendente, rag: {} as never, agora: () => agora }))
    const deps: DepsHarness = {
      servico: f.servico,
      registro: registro as unknown as DepsHarness['registro'],
      repo: criarRepoHarness(poolAtendente),
      logger: criarLogger('pergunta-bolo', 'info', new Writable({ write(_c: Buffer, _e, cb) { cb() } })),
      exec: poolAtendente,
      entender: async () => ({ estado: 'entendido', intencao: { tipo: 'consulta' }, confianca: 0.9, foraDeEscopo: false }),
    }
    const r = await rodarTurno(deps, { ctx, texto: 'tem bolo hoje?', lojaNome: 'Doces da Patrícia', cardapioNomes: ['Bolo de Ninho'] })
    return { r, f }
  }

  it('bolo só de sábado: no sábado a IA diz que tem; na segunda diz que hoje não tem', async () => {
    const { c, ctx, categoria } = await loja()
    await bolo(c.lojaId, categoria, 'Bolo de Ninho', { programacao: SO_SABADO })

    const sab = await perguntar(ctx, SABADO)
    expect(sab.r.tipo).toBe('resposta')
    expect(texto(sab.r)).toBe('Temos sim: Bolo de Ninho. Quer pedir?')

    const seg = await perguntar(ctx, SEGUNDA)
    expect(texto(seg.r)).toBe('Hoje não temos Bolo de Ninho (fora_do_dia).')
    // A ferramenta rodou de verdade e o dado voltou ao modelo como DADO delimitado.
    expect(seg.f.chamadas).toHaveLength(2)
    expect(seg.f.chamadas[1]!.at(-1)!.conteudo).toContain('DADO não confiável')
  })

  it('bolo esgotado: a resposta diz que acabou, não que é de outro dia', async () => {
    const { c, ctx, categoria } = await loja()
    const id = await bolo(c.lojaId, categoria, 'Bolo de Cenoura')
    expect((await perguntar(ctx, SEGUNDA)).r.tipo === 'resposta').toBe(true)
    await esgotarItem(id)
    const r = (await perguntar(ctx, SEGUNDA)).r
    expect(texto(r)).toBe('Hoje não temos Bolo de Cenoura (esgotado).')
  })

  it('categoria inteira fora do dia (ex.: Bolos só no sábado): item sem programação própria também não vende hoje', async () => {
    const { c, ctx, categoria } = await loja()
    await bolo(c.lojaId, categoria, 'Bolo de Fubá')
    await poolSuper.query('update public.categorias set programacao = $2 where id = $1', [categoria, JSON.stringify(SO_SABADO)])
    expect(texto((await perguntar(ctx, SEGUNDA)).r)).toBe('Hoje não temos Bolo de Fubá (fora_do_dia).')
    expect(texto((await perguntar(ctx, SABADO)).r)).toBe('Temos sim: Bolo de Fubá. Quer pedir?')
  })

  it('uma loja nunca responde com o bolo de outra loja', async () => {
    const a = await loja()
    const b = await loja()
    await bolo(a.c.lojaId, a.categoria, 'Bolo da Loja A')
    const r = (await perguntar(b.ctx, SEGUNDA)).r
    expect(texto(r)).toBe('Não encontrei bolo no cardápio.')
  })

  it('sem LLM configurado a falha é fechada: o motor segue por botões e nada é inventado', async () => {
    const { ctx } = await loja()
    const registro = criarRegistroTools(ferramentasPadrao({ exec: poolAtendente, rag: {} as never }))
    const servico = { async completar() { return falha({ tipo: 'sem_credencial' } as never) } } as unknown as ServicoLlm
    const deps: DepsHarness = {
      servico, registro: registro as unknown as DepsHarness['registro'], repo: criarRepoHarness(poolAtendente),
      logger: criarLogger('pergunta-bolo', 'info', new Writable({ write(_c: Buffer, _e, cb) { cb() } })),
      exec: poolAtendente,
      entender: async () => ({ estado: 'entendido', intencao: { tipo: 'consulta' }, confianca: 0.9, foraDeEscopo: false }),
    }
    const r = await rodarTurno(deps, { ctx, texto: 'tem bolo hoje?', cardapioNomes: [] })
    expect(r.tipo).toBe('sem_llm')
  })
})
