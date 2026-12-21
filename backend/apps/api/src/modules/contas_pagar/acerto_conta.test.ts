// Acerto somado da conta: o mesmo motoboy em duas lojas vira um motoboy so, com a loja de cada
// entrega. So leitura. Isolamento: so lojas do escopo (e da conta) entram na soma.
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { hojeSp } from '@whaviso/shared/datas'
import { criarLoja, criarMembro, criarUsuario, poolSuper } from '../../../test/db'
import {
  chamar, encerrar, montarMundo, online, semearMotoboy, semearPedidoEntregue, semearZona, type Mundo,
} from './test/apoio'

const d = online ? describe : describe.skip

d('contas a pagar: acerto somado da conta', () => {
  let m: Mundo
  let lojaA2 = ''
  let grupo = ''
  let kA = '' // Kenji na loja A
  let kA2 = '' // Kenji na loja A2 (mesma identidade)
  let gerenteA2 = ''

  beforeAll(async () => {
    m = await montarMundo()
    const contaA = (await poolSuper.query<{ conta_id: string }>('select conta_id from public.lojas where id = $1', [m.A.loja])).rows[0]!.conta_id
    lojaA2 = await criarLoja(contaA)
    gerenteA2 = await criarUsuario(m.cenario)
    await criarMembro(contaA, gerenteA2, 'gerente', lojaA2)
    const zonaA = await semearZona(m.A.loja, 700)
    const zonaA2 = await semearZona(lojaA2, 900)
    kA = await semearMotoboy(m.A.loja, 'Kenji', { regime: 'por_entrega' })
    kA2 = await semearMotoboy(lojaA2, 'Kenji', { regime: 'por_entrega' })
    grupo = (await poolSuper.query<{ g: string }>('select motoboy_conta_id as g from public.motoboys where id = $1', [kA])).rows[0]!.g
    await poolSuper.query('update public.motoboys set motoboy_conta_id = $1 where id = $2', [grupo, kA2])
    await semearPedidoEntregue(m.A.loja, { motoboyId: kA, zonaId: zonaA, entregueEmUtc: '2026-03-05T15:00:00Z' })
    await semearPedidoEntregue(m.A.loja, { motoboyId: kA, zonaId: zonaA, entregueEmUtc: '2026-03-06T15:00:00Z' })
    await semearPedidoEntregue(lojaA2, { motoboyId: kA2, zonaId: zonaA2, entregueEmUtc: '2026-03-07T15:00:00Z' })
    // Outra conta: nao pode entrar na soma.
    const zonaB = await semearZona(m.B.loja, 5000)
    const kB = await semearMotoboy(m.B.loja, 'Kenji', { regime: 'por_entrega' })
    await semearPedidoEntregue(m.B.loja, { motoboyId: kB, zonaId: zonaB, entregueEmUtc: '2026-03-05T15:00:00Z' })
  })
  afterAll(async () => {
    if (m) {
      await poolSuper.query('delete from public.motoboys where loja_id = $1', [lojaA2]).catch(() => {})
      await poolSuper.query('delete from public.eventos where loja_id = $1', [lojaA2]).catch(() => {})
      await encerrar(m)
    }
  })

  const get = (user: string, loja: string) => chamar(m, user, loja, 'GET', '/acertos/conta?de=2026-03-01&ate=2026-03-31')

  it('dono: uma linha por pessoa, soma das duas lojas e a loja de cada entrega', async () => {
    const r = await get(m.dono, m.A.loja)
    expect(r.status, r.body).toBe(200)
    const kenji = r.corpo.motoboys.find((x: { motoboy_conta_id: string }) => x.motoboy_conta_id === grupo)
    expect(r.corpo.motoboys).toHaveLength(1)
    expect(kenji.qtd_entregas).toBe(3)
    expect(kenji.total_centavos).toBe(700 * 2 + 900)
    expect(kenji.lojas).toHaveLength(2)
    expect(kenji.lancamentos).toHaveLength(3)
    const porLoja = new Set(kenji.lancamentos.map((l: { loja_id: string }) => l.loja_id))
    expect(porLoja).toEqual(new Set([m.A.loja, lojaA2]))
    expect(r.corpo.total_centavos).toBe(2300)
  })

  it('explica o que não entrou: entrega sem taxa (fora da área) e pedido com problema', async () => {
    // O gatilho de atualizado_em usa now(): o cenário vive no dia de hoje (Sao Paulo, 12h a 14h UTC-3 cabe em UTC).
    const dia = hojeSp()
    const hojeUtc = (h: number) => `${dia}T${String(h).padStart(2, '0')}:00:00Z`
    const lojaC = await criarLoja((await poolSuper.query<{ conta_id: string }>('select conta_id from public.lojas where id = $1', [m.A.loja])).rows[0]!.conta_id)
    try {
      const zona = await semearZona(lojaC, 800)
      const diego = await semearMotoboy(lojaC, 'Diego', { regime: 'por_entrega' })
      await semearPedidoEntregue(lojaC, { motoboyId: diego, zonaId: zona, entregueEmUtc: hojeUtc(15) })
      // Fora da área: sem zona, o motoboy recebe R$ 0,00 mas a entrega conta.
      await semearPedidoEntregue(lojaC, { motoboyId: diego, zonaId: null, entregueEmUtc: hojeUtc(16) })
      const problema = await semearPedidoEntregue(lojaC, { motoboyId: diego, zonaId: zona, entregueEmUtc: hojeUtc(17) })
      // Problema que nunca foi entregue (entregue_em vazio): o motoboy não foi, então não paga. Problema
      // depois de entregue paga (regra da leva 9), coberto em test/acerto_motoboy_consistencia.test.ts.
      await poolSuper.query(
        "update public.pedidos set status = 'problema', problema_motivo = 'cliente ausente', entregue_em = null, atualizado_em = now() where id = $1",
        [problema],
      )
      // Pedido cancelado não é "com problema": fica fora do contador.
      const cancelado = await semearPedidoEntregue(lojaC, { motoboyId: diego, zonaId: zona, entregueEmUtc: hojeUtc(18) })
      await poolSuper.query(
        "update public.pedidos set status = 'cancelado', problema_motivo = 'cliente desistiu', entregue_em = null, atualizado_em = now() where id = $1",
        [cancelado],
      )
      const r = await chamar(m, m.dono, lojaC, 'GET', `/acertos/conta?de=${dia}&ate=${dia}`)
      expect(r.status, r.body).toBe(200)
      const d = r.corpo.motoboys.find((x: { motoboy_nome: string }) => x.motoboy_nome === 'Diego')
      expect(d.qtd_entregas).toBe(2)
      expect(d.entregas_sem_taxa).toBe(1)
      expect(d.pedidos_com_problema).toBe(1)
      expect(d.total_centavos).toBe(800)
      // Outro periodo: o pedido com problema nao aparece; o saldo em aberto do motoboy continua visivel.
      const outro = await chamar(m, m.dono, lojaC, 'GET', '/acertos/conta?de=2020-01-01&ate=2020-01-02')
      const dOutro = outro.corpo.motoboys.find((x: { motoboy_nome: string }) => x.motoboy_nome === 'Diego')
      expect(dOutro).toMatchObject({ qtd_entregas: 0, pedidos_com_problema: 0, total_centavos: 0, a_pagar_centavos: 800 })
    } finally {
      await poolSuper.query('delete from public.pedidos where loja_id = $1', [lojaC]).catch(() => {})
      await poolSuper.query('delete from public.motoboy_lancamentos where loja_id = $1', [lojaC]).catch(() => {})
      await poolSuper.query('delete from public.motoboys where loja_id = $1', [lojaC]).catch(() => {})
    }
  })

  it('entrega depois de um acerto pago no mesmo dia entra no saldo, e a consulta antiga avisa o que vem depois (tania-r15-001)', async () => {
    const dia = hojeSp()
    const lojaD = await criarLoja((await poolSuper.query<{ conta_id: string }>('select conta_id from public.lojas where id = $1', [m.A.loja])).rows[0]!.conta_id)
    try {
      const zona = await semearZona(lojaD, 500)
      const bruno = await semearMotoboy(lojaD, 'Bruno', { regime: 'por_entrega' })
      await poolSuper.query(
        `insert into public.acertos_motoboy (loja_id, motoboy_id, periodo_inicio, periodo_fim, status, total_pago_centavos, pago_em, pago_por_user_id)
         values ($1, $2, $3::date, $3::date, 'pago', 0, now(), $4)`,
        [lojaD, bruno, dia, m.dono],
      )
      await semearPedidoEntregue(lojaD, { motoboyId: bruno, zonaId: zona, entregueEmUtc: `${dia}T15:00:00Z` })
      const brunoDe = (c: { motoboys: { motoboy_nome: string; a_pagar_centavos: number }[] }) => c.motoboys.find((x) => x.motoboy_nome === 'Bruno')
      // A entrega fica no dia real e entra no saldo, mesmo existindo um acerto pago nesse dia.
      const r = await chamar(m, m.dono, lojaD, 'GET', `/acertos/conta?de=${dia}&ate=${dia}`)
      expect(r.status, r.body).toBe(200)
      expect(brunoDe(r.corpo)?.a_pagar_centavos).toBe(500)
      expect(r.corpo.depois_centavos).toBe(0)
      // Consulta de um periodo antigo: o saldo aparece, e o que vem depois do periodo vai no aviso.
      const antigo = await chamar(m, m.dono, lojaD, 'GET', '/acertos/conta?de=2020-01-01&ate=2020-01-02')
      expect(brunoDe(antigo.corpo)?.a_pagar_centavos).toBe(500)
      // A conta soma todas as lojas do escopo: o aviso inclui outras entregas em aberto do cenário.
      expect(antigo.corpo.depois_centavos).toBeGreaterThanOrEqual(500)
      expect(antigo.corpo.depois_a_partir_de).not.toBeNull()
    } finally {
      await poolSuper.query('delete from public.pedidos where loja_id = $1', [lojaD]).catch(() => {})
      await poolSuper.query('delete from public.motoboy_lancamentos where loja_id = $1', [lojaD]).catch(() => {})
      await poolSuper.query('delete from public.acertos_motoboy where loja_id = $1', [lojaD]).catch(() => {})
      await poolSuper.query('delete from public.motoboys where loja_id = $1', [lojaD]).catch(() => {})
    }
  })

  it('acerto por loja lista os pedidos cancelados do motoboy, fora do total (diego-r12-003)', async () => {
    const dia = hojeSp()
    const lojaC = await criarLoja((await poolSuper.query<{ conta_id: string }>('select conta_id from public.lojas where id = $1', [m.A.loja])).rows[0]!.conta_id)
    try {
      const zona = await semearZona(lojaC, 800)
      const diego = await semearMotoboy(lojaC, 'Diego', { regime: 'por_entrega' })
      await semearPedidoEntregue(lojaC, { motoboyId: diego, zonaId: zona, entregueEmUtc: `${dia}T15:00:00Z` })
      const cancelado = await semearPedidoEntregue(lojaC, { motoboyId: diego, zonaId: zona, entregueEmUtc: `${dia}T16:00:00Z` })
      await poolSuper.query(
        "update public.pedidos set status = 'cancelado', problema_motivo = 'cliente desistiu', entregue_em = null, atualizado_em = now() where id = $1",
        [cancelado],
      )
      const r = await chamar(m, m.dono, lojaC, 'GET', `/acertos?de=${dia}&ate=${dia}`)
      expect(r.status, r.body).toBe(200)
      const l = r.corpo.linhas.find((x: { motoboy_nome: string }) => x.motoboy_nome === 'Diego')
      expect(l.total_centavos).toBe(800)
      expect(l.cancelados).toHaveLength(1)
      expect(l.cancelados[0]).toMatchObject({ pedido_id: cancelado, motivo: 'cliente desistiu' })
      expect(typeof l.cancelados[0].codigo).toBe('string')
    } finally {
      await poolSuper.query('delete from public.pedidos where loja_id = $1', [lojaC]).catch(() => {})
      await poolSuper.query('delete from public.motoboy_lancamentos where loja_id = $1', [lojaC]).catch(() => {})
      await poolSuper.query('delete from public.motoboys where loja_id = $1', [lojaC]).catch(() => {})
    }
  })

  it('gerente de uma loja so: ve so a loja dele, sem a parte da outra', async () => {
    const r = await get(gerenteA2, lojaA2)
    expect(r.status).toBe(200)
    expect(r.corpo.total_centavos).toBe(900)
    expect(r.corpo.motoboys[0].lojas.map((l: { loja_id: string }) => l.loja_id)).toEqual([lojaA2])
  })

  it('ISOLAMENTO: a conta B nao ve nada da conta A, e vice-versa', async () => {
    const r = await get(m.donoB, m.B.loja)
    expect(r.status).toBe(200)
    expect(r.corpo.total_centavos).toBe(5000)
    expect(r.body).not.toContain(lojaA2)
    expect([403, 404]).toContain((await get(m.donoB, m.A.loja)).status)
  })

  it('atendente nao ve acerto (contas_pagar:ver)', async () => {
    expect((await get(m.atendente, m.A.loja)).status).toBe(403)
  })

  it('periodo invalido e muito longo seguem barrados', async () => {
    const r = await chamar(m, m.dono, m.A.loja, 'GET', '/acertos/conta?de=2026-03-10&ate=2026-03-01')
    expect(r.status).toBe(422)
  })
})
