// Integracao do motoboy da conta: vinculo entre lojas, uniao, isolamento entre contas e papeis.
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { criarLogger } from '@whaviso/shared/logger'
import {
  bancoAcessivel, criarConta, criarLoja, criarMembro, criarUsuario, fecharPools, limpar, novoCenario,
  poolApi, poolSuper,
} from '../../../test/db'
import { verificadorFake } from '../../../test/app'
import { construirApp } from '../../app'
import { envSchema } from '../../env'
import { motoboysContaRoutes } from './routes'

const env = envSchema.parse({
  DATABASE_URL: 'postgres://ignorado',
  SUPABASE_URL: 'https://exemplo.supabase.co',
  APP_URL: 'http://localhost:5173',
  RATE_LIMIT_MAX: '100000',
})

const online = await bancoAcessivel()
const d = online ? describe : describe.skip

const H = (c: string) => c.repeat(64)

d('modulo motoboys_conta', () => {
  const cen = novoCenario()
  let app: Awaited<ReturnType<typeof construirApp>>
  let donoA: string, donoB: string, gerenteL1: string, atendenteL1: string
  let contaA: string, contaB: string
  let l1: string, l2: string, l3: string, lojaB: string

  async function motoboy(loja: string, nome: string, pix: string | null = null) {
    const cargo = (await poolSuper.query(`select id from public.cargos where chave='motoboy' and loja_id is null`)).rows[0].id
    const p = (await poolSuper.query(
      'insert into public.pessoas (loja_id, nome, cargo_id) values ($1,$2,$3) returning id', [loja, nome, cargo])).rows[0].id as string
    const m = (await poolSuper.query(
      `insert into public.motoboys (loja_id, nome, pessoa_id, veiculo, pix_hash) values ($1,$2,$3,'moto',$4)
       returning id, motoboy_conta_id`, [loja, nome, p, pix])).rows[0]
    return { pessoa: p, id: m.id as string, grupo: m.motoboy_conta_id as string }
  }

  const chamar = (user: string, loja: string, method: 'GET' | 'POST', url: string, payload?: object) =>
    app.inject({
      method, url: `/v1/motoboys-conta${url}`, payload,
      headers: { authorization: `Bearer ${user}`, 'x-loja-id': loja },
    })

  beforeAll(async () => {
    donoA = await criarUsuario(cen)
    donoB = await criarUsuario(cen)
    gerenteL1 = await criarUsuario(cen)
    atendenteL1 = await criarUsuario(cen)
    contaA = await criarConta(cen, donoA)
    contaB = await criarConta(cen, donoB)
    l1 = await criarLoja(contaA)
    l2 = await criarLoja(contaA)
    l3 = await criarLoja(contaA)
    lojaB = await criarLoja(contaB)
    await criarMembro(contaA, donoA, 'dono', null)
    await criarMembro(contaB, donoB, 'dono', null)
    await criarMembro(contaA, gerenteL1, 'gerente', l1)
    await criarMembro(contaA, atendenteL1, 'atendente', l1)
    app = await construirApp({
      env: { ...env, RATE_LIMIT_DESLIGADO: true },
      pool: poolApi,
      logger: criarLogger('motoboys-conta-teste', 'error'),
      verificador: verificadorFake,
      modulos: [{ prefixo: 'motoboys-conta', plugin: motoboysContaRoutes }],
    })
    await app.ready()
  })

  afterAll(async () => {
    await app?.close()
    for (const l of [l1, l2, l3, lojaB]) {
      await poolSuper.query('delete from public.motoboys where loja_id = $1', [l]).catch(() => {})
      await poolSuper.query('delete from public.pessoas where loja_id = $1', [l]).catch(() => {})
      await poolSuper.query('delete from public.eventos where loja_id = $1', [l]).catch(() => {})
    }
    await poolSuper.query('delete from public.motoboys_conta where conta_id = any($1::uuid[])', [[contaA, contaB]]).catch(() => {})
    await limpar(cen)
    await fecharPools()
  })

  it('motoboy novo ganha identidade da conta e aparece na lista', async () => {
    const m = await motoboy(l1, 'Kenji Moto')
    expect(m.grupo).toBeTruthy()
    const r = await chamar(donoA, l1, 'GET', '/')
    expect(r.statusCode).toBe(200)
    const g = r.json().itens.find((i: { id: string }) => i.id === m.grupo)
    expect(g.lojas).toHaveLength(1)
    expect(g.lojas[0].loja_id).toBe(l1)
    expect(r.json().lojas.map((l: { id: string }) => l.id).sort()).toEqual([l1, l2, l3].sort())
  })

  it('atender em outra loja cria o cadastro la, com os mesmos dados e a mesma identidade', async () => {
    const m = await motoboy(l1, 'Maria Moto', H('a'))
    const r = await chamar(donoA, l1, 'POST', `/${m.grupo}/lojas`, { loja_destino_id: l2 })
    expect(r.statusCode).toBe(200)
    const g = r.json().itens.find((i: { id: string }) => i.id === m.grupo)
    expect(g.lojas.map((l: { loja_id: string }) => l.loja_id).sort()).toEqual([l1, l2].sort())
    const linha = (await poolSuper.query(
      'select nome, pix_hash, motoboy_conta_id from public.motoboys where loja_id = $1 and nome = $2', [l2, 'Maria Moto'])).rows
    expect(linha).toHaveLength(1)
    expect(linha[0].pix_hash).toBe(H('a'))
    expect(linha[0].motoboy_conta_id).toBe(m.grupo)
    // Repetir: ja atende la.
    const dup = await chamar(donoA, l1, 'POST', `/${m.grupo}/lojas`, { loja_destino_id: l2 })
    expect(dup.statusCode).toBe(409)
  })

  it('separar uma loja devolve um motoboy proprio e permite vincular de novo', async () => {
    const m = await motoboy(l1, 'Sep Moto')
    await chamar(donoA, l1, 'POST', `/${m.grupo}/lojas`, { loja_destino_id: l3 })
    const r = await chamar(donoA, l1, 'POST', `/${m.grupo}/lojas/${l3}/separar`)
    expect(r.statusCode).toBe(200)
    const grupos = r.json().itens.filter((i: { nome: string }) => i.nome === 'Sep Moto')
    expect(grupos).toHaveLength(2)
    const sozinho = await chamar(donoA, l1, 'POST', `/${m.grupo}/lojas/${l1}/separar`)
    expect(sozinho.statusCode).toBe(409)
  })

  it('desativar um motoboy criado errado: muda o estado, não apaga, e dá para reativar', async () => {
    const m = await motoboy(l1, 'Criado Errado')
    const r = await chamar(donoA, l1, 'POST', `/${m.grupo}/lojas/${l1}/desativar`)
    expect(r.statusCode).toBe(200)
    const linha = r.json().itens.find((i: { id: string }) => i.id === m.grupo).lojas[0]
    expect(linha.ativo).toBe(false)
    const banco = (await poolSuper.query(
      'select m.ativo as m_ativo, p.ativo as p_ativo from public.motoboys m join public.pessoas p on p.id = m.pessoa_id where m.id = $1',
      [m.id])).rows[0]
    expect(banco).toEqual({ m_ativo: false, p_ativo: false })

    const volta = await chamar(donoA, l1, 'POST', `/${m.grupo}/lojas/${l1}/reativar`)
    expect(volta.statusCode).toBe(200)
    expect(volta.json().itens.find((i: { id: string }) => i.id === m.grupo).lojas[0].ativo).toBe(true)
  })

  it('desativar: atendente 403, loja de fora 404, motoboy de outra conta 404', async () => {
    const m = await motoboy(l1, 'Desativa Papel')
    expect((await chamar(atendenteL1, l1, 'POST', `/${m.grupo}/lojas/${l1}/desativar`)).statusCode).toBe(403)
    expect((await chamar(gerenteL1, l1, 'POST', `/${m.grupo}/lojas/${l2}/desativar`)).statusCode).toBe(404)
    expect((await chamar(donoB, lojaB, 'POST', `/${m.grupo}/lojas/${lojaB}/desativar`)).statusCode).toBe(404)
    expect((await chamar(gerenteL1, l1, 'POST', `/${m.grupo}/lojas/${l1}/desativar`)).statusCode).toBe(200)
  })

  it('unir dois cadastros da mesma pessoa; conflito quando existem na mesma loja', async () => {
    const a = await motoboy(l1, 'Uniao A')
    const b = await motoboy(l2, 'Uniao B')
    const r = await chamar(donoA, l1, 'POST', `/${a.grupo}/unir`, { outro_id: b.grupo })
    expect(r.statusCode).toBe(200)
    const g = r.json().itens.find((i: { id: string }) => i.id === a.grupo)
    expect(g.lojas).toHaveLength(2)
    expect(r.json().itens.find((i: { id: string }) => i.id === b.grupo)).toBeUndefined()

    const c = await motoboy(l1, 'Uniao C')
    const conf = await chamar(donoA, l1, 'POST', `/${a.grupo}/unir`, { outro_id: c.grupo })
    expect(conf.statusCode).toBe(409)
  })

  it('ISOLAMENTO: outra conta nao ve, nao vincula nem une motoboy desta conta', async () => {
    const m = await motoboy(l1, 'Segredo A')
    const mb = await motoboy(lojaB, 'Segredo B')
    const lista = (await chamar(donoB, lojaB, 'GET', '/')).json()
    expect(lista.itens.map((i: { id: string }) => i.id)).not.toContain(m.grupo)
    expect(JSON.stringify(lista)).not.toContain('Segredo A')
    // Vincular grupo da conta A usando loja da conta B.
    expect((await chamar(donoB, lojaB, 'POST', `/${m.grupo}/lojas`, { loja_destino_id: lojaB })).statusCode).toBe(404)
    // Vincular grupo da conta B a loja da conta A.
    expect((await chamar(donoB, lojaB, 'POST', `/${mb.grupo}/lojas`, { loja_destino_id: l1 })).statusCode).toBe(404)
    // Unir grupos de contas diferentes.
    expect((await chamar(donoA, l1, 'POST', `/${m.grupo}/unir`, { outro_id: mb.grupo })).statusCode).toBe(404)
    expect((await chamar(donoB, lojaB, 'POST', `/${mb.grupo}/unir`, { outro_id: m.grupo })).statusCode).toBe(404)
  })

  it('ISOLAMENTO no banco: linha de uma conta nao pode apontar para identidade de outra', async () => {
    const mb = await motoboy(lojaB, 'Banco B')
    const m = await motoboy(l1, 'Banco A')
    await expect(
      poolSuper.query('update public.motoboys set motoboy_conta_id = $1 where id = $2', [mb.grupo, m.id]),
    ).rejects.toThrow()
  })

  it('papeis: atendente nao gerencia; gerente de uma loja so enxerga e gerencia essa loja', async () => {
    const m = await motoboy(l1, 'Papel Moto')
    expect((await chamar(atendenteL1, l1, 'POST', `/${m.grupo}/lojas`, { loja_destino_id: l1 })).statusCode).toBe(403)
    const lista = (await chamar(gerenteL1, l1, 'GET', '/')).json()
    expect(lista.lojas.map((l: { id: string }) => l.id)).toEqual([l1])
    // Gerente da loja 1 nao pode marcar a loja 2.
    const r = await chamar(gerenteL1, l1, 'POST', `/${m.grupo}/lojas`, { loja_destino_id: l2 })
    expect(r.statusCode).toBe(404)
  })

  it('propaga Pix e veiculo entre as lojas do mesmo motoboy', async () => {
    const m = await motoboy(l1, 'Prop Moto', H('b'))
    await chamar(donoA, l1, 'POST', `/${m.grupo}/lojas`, { loja_destino_id: l2 })
    await poolSuper.query(`update public.motoboys set pix_hash = $2, veiculo = 'carro' where id = $1`, [m.id, H('c')])
    const irmao = (await poolSuper.query(
      'select pix_hash, veiculo from public.motoboys where loja_id = $1 and motoboy_conta_id = $2', [l2, m.grupo])).rows[0]
    expect(irmao).toEqual({ pix_hash: H('c'), veiculo: 'carro' })
  })
})
