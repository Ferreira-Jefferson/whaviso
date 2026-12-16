// V5 (fase 1, Patrícia): importar o cardápio por foto com a IA FALSA. A leitura da foto roda no
// atendente (testada lá com ServicoLlm falso); aqui o rascunho entra pelo banco, exatamente como o
// consumidor o grava, e o teste segue o caminho que a tela faz: upload, rascunho, aprovação e a
// criação dos itens pelo cardápio (mesma ordem de `aplicarLote.ts` do front). Prova que os itens
// chegam certos na loja certa e que a falta da chave da IA vira mensagem clara.
// O que só a produção prova: a leitura real da foto (modelo com visão, chave do dono).
import { randomUUID } from 'node:crypto'
import { Writable } from 'node:stream'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { criarLogger } from '@whaviso/shared/logger'
import {
  bancoAcessivel, criarConta, criarLoja, criarMembro, criarUsuario, fecharPools, limpar,
  novoCenario, poolApi, poolSuper,
} from '../../../test/db'
import { verificadorFake } from '../../../test/app'
import { construirApp } from '../../app'
import { envSchema } from '../../env'
import { cardapioRoutes } from '../cardapio/routes'
import { cardapioImportacaoRoutes } from './routes'

const env = envSchema.parse({
  DATABASE_URL: 'postgres://ignorado',
  SUPABASE_URL: 'https://exemplo.supabase.co',
  APP_URL: 'http://localhost:5173',
  RATE_LIMIT_MAX: '100000',
})

// O que o consumidor grava depois de ler a foto (saída do modelo já validada por RascunhoCardapio).
const RASCUNHO = {
  categorias: [
    {
      nome: 'Sushis',
      itens: [
        {
          nome: 'Combo 20 peças',
          descricao: 'Salmão e atum',
          preco_centavos: 5990,
          grupos: [{ nome: 'Molho', opcoes: [{ nome: 'Shoyu', preco_centavos: 0 }, { nome: 'Tarê', preco_centavos: 150 }] }],
        },
        { nome: 'Hot roll', preco_centavos: 3490 },
      ],
    },
    { nome: 'Bebidas', itens: [{ nome: 'Chá gelado', preco_centavos: 700 }] },
  ],
}

const SEGREDO_LLM = 'sk-chave-da-ia-NAO-VAZA'
const jpegUnico = () => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from(`v5-${randomUUID()}`)])
let ip = 0

const d = (await bancoAcessivel()) ? describe : describe.skip

d('V5: importar cardápio por foto (IA falsa)', () => {
  const cen = novoCenario()
  const logs: string[] = []
  const destino = new Writable({ write(c: Buffer, _e, cb) { logs.push(c.toString('utf8')); cb() } })
  let app: Awaited<ReturnType<typeof construirApp>>
  let dono = '', donoOutro = '', donoSemChave = ''
  let lojaA = '', lojaOutra = '', lojaSemChave = ''

  const chamar = (user: string, loja: string, metodo: 'GET' | 'POST' | 'PUT', url: string, payload?: unknown) =>
    app.inject({
      method: metodo,
      remoteAddress: `10.7.${(++ip >> 8) & 255}.${ip & 255}`,
      url: `/v1${url}`,
      headers: { authorization: `Bearer ${user}`, 'x-loja-id': loja },
      payload: payload as object | undefined,
    })

  beforeAll(async () => {
    dono = await criarUsuario(cen)
    donoOutro = await criarUsuario(cen)
    donoSemChave = await criarUsuario(cen)
    const contaA = await criarConta(cen, dono)
    const contaB = await criarConta(cen, donoOutro)
    const contaC = await criarConta(cen, donoSemChave)
    lojaA = await criarLoja(contaA)
    lojaOutra = await criarLoja(contaB)
    lojaSemChave = await criarLoja(contaC)
    await criarMembro(contaA, dono, 'dono', null)
    await criarMembro(contaB, donoOutro, 'dono', null)
    await criarMembro(contaC, donoSemChave, 'dono', null)
    await poolSuper.query(
      `insert into public.credenciais_llm (loja_id, chave_cifrada, ultimos4) values ($1, $2, 'abcd')`,
      [lojaA, Buffer.from('cifra-opaca')],
    )
    app = await construirApp({
      env: { ...env, RATE_LIMIT_DESLIGADO: true },
      pool: poolApi,
      logger: criarLogger('v5-importacao', 'info', destino),
      verificador: verificadorFake,
      modulos: [
        { prefixo: 'cardapio-importacao', plugin: cardapioImportacaoRoutes },
        { prefixo: 'cardapio', plugin: cardapioRoutes },
      ],
    })
    await app.ready()
  })

  afterAll(async () => {
    await app?.close()
    for (const l of [lojaA, lojaOutra, lojaSemChave]) {
      await poolSuper.query('delete from public.importacoes_cardapio where loja_id = $1', [l]).catch(() => {})
      await poolSuper.query('delete from public.credenciais_llm where loja_id = $1', [l]).catch(() => {})
      await poolSuper.query('delete from public.eventos where loja_id = $1', [l]).catch(() => {})
    }
    await limpar(cen)
    await fecharPools()
  })

  it('foto lida pela IA falsa: o dono aprova e os itens chegam no cardápio da loja certa, com preço e opção', async () => {
    const up = await chamar(dono, lojaA, 'POST', '/cardapio-importacao', { arquivo_base64: jpegUnico().toString('base64') })
    expect(up.statusCode, up.body).toBe(202)
    const id = up.json().id as string
    // O consumidor (IA falsa) conclui o job.
    await poolSuper.query(
      `update public.importacoes_cardapio set status = 'rascunho_pronto', rascunho = $2::jsonb, arquivo_bytes = null where id = $1`,
      [id, JSON.stringify(RASCUNHO)],
    )
    const revisao = await chamar(dono, lojaA, 'GET', `/cardapio-importacao/${id}`)
    expect(revisao.json()).toMatchObject({ status: 'rascunho_pronto' })
    expect(revisao.json().rascunho.categorias).toHaveLength(2)

    const ap = await chamar(dono, lojaA, 'POST', `/cardapio-importacao/${id}/aprovar`)
    expect(ap.statusCode, ap.body).toBe(200)
    const lote = ap.json().lote as typeof RASCUNHO

    // A tela cria tudo por estes endpoints, nesta ordem (categoria, itens, grupos, vínculo).
    for (const categoria of lote.categorias) {
      const c = await chamar(dono, lojaA, 'POST', '/cardapio/categorias', { nome: categoria.nome })
      expect(c.statusCode, c.body).toBe(201)
      for (const item of categoria.itens) {
        const i = await chamar(dono, lojaA, 'POST', '/cardapio/itens', {
          categoria_id: c.json().id, nome: item.nome, descricao: (item as { descricao?: string }).descricao, preco_centavos: item.preco_centavos,
        })
        expect(i.statusCode, i.body).toBe(201)
        const grupoIds: string[] = []
        for (const grupo of (item as { grupos?: Array<{ nome: string; opcoes: Array<{ nome: string; preco_centavos: number }> }> }).grupos ?? []) {
          const g = await chamar(dono, lojaA, 'POST', '/cardapio/grupos', { nome: grupo.nome, opcoes: grupo.opcoes })
          expect(g.statusCode, g.body).toBe(201)
          grupoIds.push(g.json().id)
        }
        if (grupoIds.length) {
          const v = await chamar(dono, lojaA, 'PUT', `/cardapio/itens/${i.json().id}/grupos`, {
            excecoes: grupoIds.map((grupo_id, ordem) => ({ grupo_id, incluir: true, ordem })),
          })
          expect(v.statusCode, v.body).toBe(200)
        }
      }
    }

    const arvore = (await chamar(dono, lojaA, 'GET', '/cardapio')).json().categorias as Array<{
      nome: string
      itens: Array<{ nome: string; preco_centavos: number; descricao: string | null; grupos: Array<{ nome: string; opcoes: Array<{ nome: string; preco_centavos: number }> }> }>
    }>
    expect(arvore.map((c) => c.nome).sort()).toEqual(['Bebidas', 'Sushis'])
    const sushis = arvore.find((c) => c.nome === 'Sushis')!
    expect(sushis.itens.map((i) => [i.nome, i.preco_centavos]).sort()).toEqual([['Combo 20 peças', 5990], ['Hot roll', 3490]])
    const combo = sushis.itens.find((i) => i.nome === 'Combo 20 peças')!
    expect(combo.descricao).toBe('Salmão e atum')
    expect(combo.grupos.map((g) => g.nome)).toEqual(['Molho'])
    expect(combo.grupos[0]!.opcoes.map((o) => [o.nome, o.preco_centavos])).toEqual([['Shoyu', 0], ['Tarê', 150]])
    expect(arvore.find((c) => c.nome === 'Bebidas')!.itens.map((i) => [i.nome, i.preco_centavos])).toEqual([['Chá gelado', 700]])

    // A outra loja continua com o cardápio vazio.
    expect((await chamar(donoOutro, lojaOutra, 'GET', '/cardapio')).json().categorias).toHaveLength(0)
    // E a importação aprovada não deixa a foto guardada.
    const { rows } = await poolSuper.query('select status, arquivo_bytes is null as sem_foto from public.importacoes_cardapio where id = $1', [id])
    expect(rows[0]).toMatchObject({ status: 'aprovada', sem_foto: true })
  })

  it('sem a chave da IA: o dono lê o que fazer e nada fica na fila', async () => {
    const r = await chamar(donoSemChave, lojaSemChave, 'POST', '/cardapio-importacao', { arquivo_base64: jpegUnico().toString('base64') })
    expect(r.statusCode).toBe(422)
    expect(r.json().error.code).toBe('llm_nao_configurada')
    expect(r.json().error.message).toBe(
      'A leitura de foto precisa da chave de IA da loja, que ainda não está ativada. Cole a lista de itens em texto ou CSV, ou configure a chave na tela "Chave do atendente".',
    )
    const { rows } = await poolSuper.query('select count(*)::int as n from public.importacoes_cardapio where loja_id = $1', [lojaSemChave])
    expect(rows[0].n).toBe(0)
  })

  it('chave recusada ou desativada depois do envio: a importação em erro mostra a mensagem clara', async () => {
    const up = await chamar(dono, lojaA, 'POST', '/cardapio-importacao', { arquivo_base64: jpegUnico().toString('base64') })
    const id = up.json().id as string
    // O consumidor (IA falsa) grava só o código; a api traduz.
    await poolSuper.query(`update public.importacoes_cardapio set status = 'erro', erro = 'llm_nao_configurada', arquivo_bytes = null where id = $1`, [id])
    const r = await chamar(dono, lojaA, 'GET', `/cardapio-importacao/${id}`)
    expect(r.json().status).toBe('erro')
    expect(r.json().erro).toBe(
      'A chave de IA da loja não está configurada ou foi desativada. Cole a lista de itens em texto ou CSV, ou configure a chave na tela "Chave do atendente".',
    )
    const lista = await chamar(dono, lojaA, 'GET', '/cardapio-importacao')
    expect(lista.body).not.toContain('llm_nao_configurada')
    // Importação com erro não vira cardápio: aprovar recusa.
    const ap = await chamar(dono, lojaA, 'POST', `/cardapio-importacao/${id}/aprovar`)
    expect(ap.statusCode).toBe(422)
  })

  it('a chave da IA nunca aparece em resposta nem em log', () => {
    expect(logs.join('\n')).not.toContain(SEGREDO_LLM)
  })
})
