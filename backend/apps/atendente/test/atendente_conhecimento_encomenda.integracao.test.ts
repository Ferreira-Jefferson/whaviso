// Atendente da Patrícia, até a fronteira da IA paga: o documento "Tem bolo hoje?" (48 horas de
// antecedência, sinal de 50% no Pix) é ingerido e recuperado para a pergunta do cliente, e a
// resposta de outra loja nunca aparece. O embedding é falso (vetor fixo): nenhuma chamada paga.
// O que só a produção prova: a redação final da resposta pelo modelo real e o envio pela Meta.
import { afterAll, afterEach, describe, expect, it } from 'vitest'
import { ok } from '@whaviso/shared/clientes'
import { criarLogger } from '@whaviso/shared/logger'
import {
  buscarConhecimento, criarClienteEmbeddingsPlataforma, criarRerankerNulo, DIM_EMBEDDING, ingerirDocumento,
  _resetVetorCache, type DepsRetriever,
} from '../src/shared/rag'
import type { AdaptadorProvedor } from '../src/shared/llm_client'
import { escopoLoja } from '../src/shared/escopo'
import { bancoAcessivel, fecharPools, limpar, poolAtendente, poolSuper, semear } from './db'

const online = await bancoAcessivel()
const logger = criarLogger('atendente-patricia', 'silent')

function adaptadorFalso(): AdaptadorProvedor {
  const falha = (): never => { throw new Error('nao usado') }
  return {
    provedor: 'openrouter',
    completar: falha as never,
    transcrever: falha as never,
    descreverImagem: falha as never,
    async embutir(e) {
      return ok({
        vetores: e.textos.map(() => new Array(DIM_EMBEDDING).fill(0.1) as number[]),
        uso: { tokensIn: 3, tokensOut: 0, custoEstimadoCentavos: 0 },
      })
    },
  } as AdaptadorProvedor
}

const embeddings = () =>
  criarClienteEmbeddingsPlataforma({ adaptador: adaptadorFalso(), logger, obterChave: () => 'chave-de-teste-plataforma' })
const deps = (): DepsRetriever => ({ exec: poolAtendente, embeddings: embeddings(), reranker: criarRerankerNulo() })

async function documento(lojaId: string, titulo: string, conteudo: string): Promise<string> {
  const r = await poolSuper.query(
    `insert into public.documentos (loja_id, tipo, titulo, conteudo, status)
     values ($1,'faq'::documento_tipo,$2,$3,'aprovado'::documento_status) returning id`,
    [lojaId, titulo, conteudo],
  )
  return r.rows[0].id as string
}

const contas: string[] = []
afterEach(async () => { while (contas.length) await limpar(contas.pop()!) })
afterAll(fecharPools)

describe.skipIf(!online)('atendente: conhecimento de encomenda (Patrícia)', () => {
  it('"Tem bolo hoje?" é ingerido sem bloqueio e a pergunta do cliente recupera a regra das 48 horas e do sinal', async () => {
    _resetVetorCache()
    const a = await semear()
    contas.push(a.contaId)
    const doc = await documento(
      a.lojaId, 'Tem bolo hoje?',
      'Bolo é só por encomenda, com 48 horas de antecedência. Cobramos sinal de 50% no Pix para reservar a data.',
    )
    const r = await ingerirDocumento({ exec: poolAtendente, embeddings: embeddings(), logger }, doc)
    expect(r.pulado).toBeUndefined()
    expect(r.chunks).toBeGreaterThan(0)

    const trechos = await buscarConhecimento(deps(), { escopo: escopoLoja(a.lojaId), consulta: 'tem bolo hoje? quanto de sinal?' })
    expect(trechos.length).toBeGreaterThan(0)
    expect(trechos[0]!.documentoId).toBe(doc)
    expect(trechos[0]!.texto).toContain('48 horas')
    expect(trechos[0]!.texto).toContain('50%')
  })

  it('a regra da Patrícia não vaza para a consulta de outra loja', async () => {
    _resetVetorCache()
    const a = await semear()
    const b = await semear()
    contas.push(a.contaId, b.contaId)
    const doc = await documento(a.lojaId, 'Tem bolo hoje?', 'Bolo só por encomenda, com 48 horas de antecedência e sinal de 50% no Pix.')
    await ingerirDocumento({ exec: poolAtendente, embeddings: embeddings(), logger }, doc)
    const deB = await buscarConhecimento(deps(), { escopo: escopoLoja(b.lojaId), consulta: 'tem bolo hoje?' })
    expect(deB.filter((t) => t.documentoId === doc)).toHaveLength(0)
  })
})
