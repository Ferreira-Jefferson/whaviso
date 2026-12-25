// Trazer cadastro de outra loja, de ponta a ponta com os módulos reais. O que esta suíte prova:
// 1) traz sem redigitar e sem duplicar (nem com dois cliques juntos); 2) dinheiro é de uma loja só:
// pedido, venda e fixo do motoboy nunca vão junto; 3) apagar ou mudar numa loja não mexe na outra;
// 4) nunca cruza contas nem loja que o usuário não enxerga.
import { randomUUID } from 'node:crypto'
import type { InjectOptions } from 'fastify'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { criarCifra } from '@whaviso/shared/cifra'
import {
  bancoAcessivel, criarConta, criarLoja, criarMembro, criarUsuario, fecharPools, limpar, novoCenario,
  poolApi, poolSuper,
} from '../../../test/db'
import { verificadorFake } from '../../../test/app'
import { construirApp } from '../../app'
import { envSchema } from '../../env'
import { cardapioRoutes } from '../../modules/cardapio/routes'
import { criarContasPagarRoutes } from '../../modules/contas_pagar/routes'
import { motoboysContaRoutes } from '../../modules/motoboys_conta/routes'
import { criarPessoasRoutes } from '../../modules/pessoas/routes'
import { zonasEntregaRoutes } from '../../modules/zonas_entrega/routes'

const online = await bancoAcessivel()
const d = online ? describe : describe.skip
const cifra = criarCifra('master-key-de-teste-trazer-loja-0123456')

d('trazer cadastro de outra loja', () => {
  const cen = novoCenario()
  let app: Awaited<ReturnType<typeof construirApp>>
  let dono = ''
  let donoB = ''
  let gerenteDestino = ''
  let origem = ''
  let destino = ''
  let lojaB = ''
  const lojas: string[] = []

  const chamar = async (
    user: string, loja: string, method: NonNullable<InjectOptions['method']>, url: string, payload?: object,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- corpo JSON livre nos testes
  ): Promise<{ status: number; corpo: any }> => {
    const res = await app.inject({
      method, url: `/v1${url}`, headers: { authorization: `Bearer ${user}`, 'x-loja-id': loja },
      ...(payload ? { payload } : {}),
    })
    return { status: res.statusCode, corpo: res.body ? res.json() : null }
  }
  const ok = async (...a: Parameters<typeof chamar>) => {
    const r = await chamar(...a)
    expect(r.status, JSON.stringify(r.corpo)).toBeLessThan(300)
    return r.corpo
  }
  const trazer = (area: string, user = dono, para = destino, de = origem) =>
    chamar(user, para, 'POST', `/${area}/trazer`, { loja_origem_id: de })
  const AREAS = ['cardapio', 'zonas', 'pessoas', 'motoboys-conta']

  const cargo = async (loja: string, nome: string): Promise<string> =>
    (await ok(dono, loja, 'GET', '/pessoas/cargos')).itens.find((c: { nome: string }) => c.nome === nome).id
  const equipe = async (loja: string) =>
    (await ok(dono, loja, 'GET', '/pessoas?incluir_inativos=true')).itens as
      { id: string; nome: string; cargo_nome: string; ativo: boolean; telefone_mascarado: string | null }[]
  const zonas = async (loja: string) =>
    (await ok(dono, loja, 'GET', '/zonas')).itens as
      { id: string; bairro: string; taxa_cliente_centavos: number; valor_motoboy_centavos: number }[]
  const itens = async (loja: string) =>
    ((await ok(dono, loja, 'GET', '/cardapio')).categorias as { itens: { id: string; nome: string; preco_centavos: number; ativo: boolean }[] }[])
      .flatMap((c) => c.itens)
  const bairro = (nome: string, taxa: number, motoboy: number) => ({
    tipo: 'bairro', nome, bairro: nome, taxa_cliente_centavos: taxa, valor_motoboy_centavos: motoboy,
  })
  async function motoboy(loja: string, nome: string, entrega: object): Promise<string> {
    const p = await ok(dono, loja, 'POST', '/pessoas', { nome, cargo_id: await cargo(loja, 'Motoboy') })
    await ok(dono, loja, 'PUT', `/pessoas/${p.id}/entrega`, entrega)
    return p.id
  }
  const linhaMotoboy = async (loja: string, nome: string) =>
    (await poolSuper.query(
      `select id, pessoa_id, motoboy_conta_id, ativo, placa, pix_hash is not null as tem_pix, regime_pagamento, valor_fixo_centavos
         from public.motoboys where loja_id = $1 and nome = $2`, [loja, nome])).rows

  beforeAll(async () => {
    dono = await criarUsuario(cen)
    donoB = await criarUsuario(cen)
    gerenteDestino = await criarUsuario(cen)
    const contaA = await criarConta(cen, dono)
    const contaB = await criarConta(cen, donoB)
    origem = await criarLoja(contaA)
    destino = await criarLoja(contaA)
    lojaB = await criarLoja(contaB)
    lojas.push(origem, destino, lojaB)
    await criarMembro(contaA, dono, 'dono', null)
    await criarMembro(contaB, donoB, 'dono', null)
    await criarMembro(contaA, gerenteDestino, 'gerente', destino)
    app = await construirApp({
      env: {
        ...envSchema.parse({
          DATABASE_URL: 'postgres://ignorado', SUPABASE_URL: 'https://exemplo.supabase.co',
          APP_URL: 'http://localhost:5173', RATE_LIMIT_MAX: '100000',
        }),
        RATE_LIMIT_DESLIGADO: true,
      },
      pool: poolApi, logger: false, verificador: verificadorFake,
      modulos: [
        { prefixo: 'cardapio', plugin: cardapioRoutes },
        { prefixo: 'zonas', plugin: zonasEntregaRoutes },
        { prefixo: 'pessoas', plugin: criarPessoasRoutes(cifra) },
        { prefixo: 'motoboys-conta', plugin: motoboysContaRoutes },
        { prefixo: 'contas-pagar', plugin: criarContasPagarRoutes(cifra) },
      ],
    })
    await app.ready()

    const cat = await ok(dono, origem, 'POST', '/cardapio/categorias', { nome: 'Marmitas' })
    for (const [nome, preco] of [['Marmita P', 2000], ['Marmita G', 2800], ['Fora de linha', 900]] as const) {
      await ok(dono, origem, 'POST', '/cardapio/itens', { categoria_id: cat.id, nome, preco_centavos: preco })
    }
    const fora = (await itens(origem)).find((i) => i.nome === 'Fora de linha')!
    await ok(dono, origem, 'POST', `/cardapio/itens/${fora.id}/disponibilidade`, { ativo: false })

    await ok(dono, origem, 'POST', '/zonas', bairro('Santo André', 700, 800))
    await ok(dono, origem, 'POST', '/zonas', bairro('Vera Cruz', 600, 700))
    await ok(dono, origem, 'PUT', '/zonas/cobranca', { modo: 'distancia' })

    await ok(dono, origem, 'POST', '/pessoas/cargos', { nome: 'Saladeira' })
    await ok(dono, origem, 'POST', '/pessoas', { nome: 'Ana Lima', cargo_id: await cargo(origem, 'Saladeira'), telefone: '+5512988887001' })
    await ok(dono, origem, 'POST', '/pessoas', { nome: 'José Prado', cargo_id: await cargo(origem, 'Garçom') })

    await motoboy(origem, 'Bruno', {
      veiculo: 'moto', placa: 'ABC1D23', pix_tipo: 'email', pix: 'bruno@exemplo.com',
      regime_pagamento: 'fixo_mais_entrega', periodicidade_fixo: 'dia', valor_fixo_centavos: 5000,
    })
  })

  afterAll(async () => {
    await app?.close()
    for (const apagar of [
      'delete from public.pedidos where loja_id = any($1::uuid[])',
      'delete from public.motoboy_lancamentos where loja_id = any($1::uuid[])',
      'delete from public.motoboys where loja_id = any($1::uuid[])',
      'delete from public.pessoas where loja_id = any($1::uuid[])',
      'delete from public.eventos where loja_id = any($1::uuid[])',
    ]) await poolSuper.query(apagar, [lojas]).catch(() => {})
    await limpar(cen)
    await fecharPools()
  })

  it('traz tudo de uma vez, com os mesmos preços; dois cliques juntos não duplicam', async () => {
    for (const area of AREAS) {
      const rs = await Promise.all([trazer(area), trazer(area)])
      expect(rs.map((r) => r.status), area).toEqual([200, 200])
      const n = area === 'motoboys-conta' ? 1 : 2
      expect(rs.map((r) => r.corpo.copiados).sort(), area).toEqual([0, n])
      expect(rs.map((r) => r.corpo.ignorados).sort(), area).toEqual([0, n])
    }
    expect((await itens(destino)).map((i) => [i.nome, i.preco_centavos])).toEqual([['Marmita P', 2000], ['Marmita G', 2800]])
    expect((await zonas(destino)).map((z) => [z.bairro, z.taxa_cliente_centavos, z.valor_motoboy_centavos]))
      .toEqual([['Santo André', 700, 800], ['Vera Cruz', 600, 700]])
    expect((await ok(dono, destino, 'GET', '/zonas/cobranca')).modo).toBe('distancia')
    const pessoas = await equipe(destino)
    expect(pessoas.map((p) => [p.nome, p.cargo_nome])).toEqual([['Ana Lima', 'Saladeira'], ['Bruno', 'Motoboy'], ['José Prado', 'Garçom']])
    expect(pessoas[0]!.telefone_mascarado).toContain('7001')
  })

  it('motoboy é a mesma pessoa nas duas, mas a diária fica só na loja onde foi combinada', async () => {
    const [de] = await linhaMotoboy(origem, 'Bruno')
    const [para] = await linhaMotoboy(destino, 'Bruno')
    expect(para.motoboy_conta_id).toBe(de.motoboy_conta_id)
    expect(para).toMatchObject({ placa: 'ABC1D23', tem_pix: true, regime_pagamento: 'por_entrega', valor_fixo_centavos: 0 })
    expect(de).toMatchObject({ regime_pagamento: 'fixo_mais_entrega', valor_fixo_centavos: 5000 })
  })

  it('pedido entregue na loja A não aparece nem soma na loja B; a visão da conta não paga a diária 2 vezes', async () => {
    const entregar = async (loja: string) => {
      const [m] = await linhaMotoboy(loja, 'Bruno')
      const z = (await zonas(loja)).find((x) => x.bairro === 'Santo André')!
      await poolSuper.query(
        `insert into public.pedidos (loja_id, codigo, status, modalidade, subtotal_centavos, total_centavos, motoboy_id, zona_id, entregue_em, criado_em)
         values ($1, $2, 'entregue', 'entrega', 2000, 2000, $3, $4, '2026-03-05T15:00:00Z', '2026-03-05T14:00:00Z')`,
        [loja, `T${randomUUID().slice(0, 8)}`, m.id, z.id])
    }
    const periodo = '?de=2026-03-01&ate=2026-03-31'
    const daLoja = async (loja: string) =>
      (await ok(dono, loja, 'GET', `/contas-pagar/acertos${periodo}`)).linhas.find((l: { motoboy_nome: string }) => l.motoboy_nome === 'Bruno')

    await entregar(origem)
    expect(await daLoja(origem)).toMatchObject({ qtd_entregas: 1, total_centavos: 5800, a_pagar_centavos: 5800 })
    // A loja B não deve nada: nem a entrega, nem a diária da A.
    expect(await daLoja(destino)).toBeUndefined()

    await entregar(destino)
    expect(await daLoja(destino)).toMatchObject({ qtd_entregas: 1, total_centavos: 800, fixo_centavos: 0 })
    expect(await daLoja(origem)).toMatchObject({ qtd_entregas: 1, total_centavos: 5800 })
    const conta = await ok(dono, destino, 'GET', `/contas-pagar/acertos/conta${periodo}`)
    expect(conta.total_centavos).toBe(5800 + 800)
  })

  it('marcar uma loja a mais, um motoboy por vez, também não copia a diária', async () => {
    await motoboy(origem, 'Carla', { veiculo: 'moto', regime_pagamento: 'fixo', periodicidade_fixo: 'mes', valor_fixo_centavos: 90000 })
    const [de] = await linhaMotoboy(origem, 'Carla')
    await ok(dono, origem, 'POST', `/motoboys-conta/${de.motoboy_conta_id}/lojas`, { loja_destino_id: destino })
    expect((await linhaMotoboy(destino, 'Carla'))[0]).toMatchObject({ regime_pagamento: 'por_entrega', valor_fixo_centavos: 0 })
  })

  it('apagar ou mudar na loja B não mexe na loja A, em nenhuma das áreas', async () => {
    const antes = { itens: await itens(origem), zonas: await zonas(origem), equipe: await equipe(origem), bruno: await linhaMotoboy(origem, 'Bruno') }

    const [item] = await itens(destino)
    await ok(dono, destino, 'PATCH', `/cardapio/itens/${item!.id}`, { preco_centavos: 9900 })
    await ok(dono, destino, 'POST', `/cardapio/itens/${item!.id}/disponibilidade`, { ativo: false })
    const [z1, z2] = await zonas(destino)
    await ok(dono, destino, 'POST', `/zonas/${z1!.id}/desativar`)
    await ok(dono, destino, 'PATCH', `/zonas/${z2!.id}`, { taxa_cliente_centavos: 1500 })
    const ana = (await equipe(destino)).find((p) => p.nome === 'Ana Lima')!
    await ok(dono, destino, 'PATCH', `/pessoas/${ana.id}`, { ativo: false, telefone: null })
    // Limpar Pix e placa também é apagar: vale só aqui.
    const [bruno] = await linhaMotoboy(destino, 'Bruno')
    await ok(dono, destino, 'PUT', `/pessoas/${bruno.pessoa_id}/entrega`, {
      veiculo: 'moto', placa: null, pix_tipo: null, pix: null, regime_pagamento: 'por_entrega', periodicidade_fixo: 'dia', valor_fixo_centavos: 0,
    })
    await ok(dono, destino, 'POST', `/motoboys-conta/${bruno.motoboy_conta_id}/lojas/${destino}/desativar`)
    expect((await linhaMotoboy(destino, 'Bruno'))[0]).toMatchObject({ ativo: false, placa: null, tem_pix: false })

    expect({ itens: await itens(origem), zonas: await zonas(origem), equipe: await equipe(origem), bruno: await linhaMotoboy(origem, 'Bruno') })
      .toEqual(antes)
  })

  it('trazer de novo não desfaz o que a loja B mudou ou desligou de propósito', async () => {
    for (const area of AREAS) {
      expect((await trazer(area)).corpo.copiados, area).toBe(0)
    }
    expect((await itens(destino)).find((i) => i.nome === 'Marmita P')).toMatchObject({ preco_centavos: 9900, ativo: false })
    expect((await equipe(destino)).find((p) => p.nome === 'Ana Lima')!.ativo).toBe(false)
    expect((await linhaMotoboy(destino, 'Bruno'))[0].ativo).toBe(false)
    expect((await zonas(destino)).find((z) => z.bairro === 'Vera Cruz')!.taxa_cliente_centavos).toBe(1500)
    const { itens: todas } = await ok(dono, destino, 'GET', '/zonas?incluir_inativas=true')
    expect(todas.filter((z: { bairro: string }) => z.bairro === 'Santo André').map((z: { ativo: boolean }) => z.ativo)).toEqual([false])
  })

  it('quem trocou de motoboy para outro cargo vem uma vez só, como funcionário', async () => {
    await motoboy(origem, 'Aiko', { veiculo: 'moto', regime_pagamento: 'por_entrega', periodicidade_fixo: 'dia', valor_fixo_centavos: 0 })
    const [aiko] = await linhaMotoboy(origem, 'Aiko')
    await ok(dono, origem, 'PATCH', `/pessoas/${aiko.pessoa_id}`, { cargo_id: await cargo(origem, 'Garçom') })
    for (const area of AREAS) await trazer(area)
    expect((await equipe(destino)).filter((p) => p.nome === 'Aiko')).toHaveLength(1)
    expect(await linhaMotoboy(destino, 'Aiko')).toHaveLength(0)
  })

  it('homônimo já cadastrado na loja não vira segundo motoboy', async () => {
    await motoboy(origem, 'Zé Moto', { veiculo: 'moto', regime_pagamento: 'por_entrega', periodicidade_fixo: 'dia', valor_fixo_centavos: 0 })
    await motoboy(destino, 'ze  moto', { veiculo: 'moto', regime_pagamento: 'por_entrega', periodicidade_fixo: 'dia', valor_fixo_centavos: 0 })
    expect((await trazer('motoboys-conta')).corpo.copiados).toBe(0)
  })

  it('ISOLAMENTO: outra conta, loja que o usuário não vê e a própria loja são recusadas', async () => {
    for (const area of AREAS) {
      expect((await trazer(area, donoB, lojaB, origem)).status, area).toBe(404)
      expect((await trazer(area, dono, destino, lojaB)).status, area).toBe(404)
      expect((await trazer(area, gerenteDestino, destino, origem)).status, area).toBe(404)
      expect((await trazer(area, dono, destino, destino)).status, area).toBe(422)
      expect([403, 404], area).toContain((await trazer(area, donoB, destino, origem)).status)
    }
    expect(await itens(lojaB).catch(() => [])).toEqual([])
    const n = (await poolSuper.query('select count(*)::int as n from public.pessoas where loja_id = $1', [lojaB])).rows[0].n
    expect(n).toBe(0)
  })
})
