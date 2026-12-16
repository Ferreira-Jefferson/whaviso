// Aviso ativo de estoque mínimo (patricia-l8-alerta-ativo). Quando o insumo cruza o mínimo, o banco
// enfileira um e-mail ao dono em emails_outbox, uma vez por cruzamento. O teste para na outbox:
// nada é enviado e nada vai para o WhatsApp (envios).
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { randomUUID } from 'node:crypto'
import {
  bancoAcessivel, criarConta, criarLoja, criarUsuario, fecharPools, limpar, novoCenario, poolSuper,
} from '../../../test/db'

const online = await bancoAcessivel()
const d = online ? describe : describe.skip

d('estoque: aviso ativo ao cruzar o mínimo', () => {
  const cen = novoCenario()
  const email = `dono-${randomUUID().slice(0, 8)}@exemplo.com`
  let loja = '', insumo = ''

  const avisos = async () =>
    (await poolSuper.query(
      `select para, template, payload, status from public.emails_outbox
        where template = 'estoque_minimo' and payload->>'insumo' = 'Farinha Aviso' and para = $1
        order by criado_em`, [email],
    )).rows as Array<{ para: string; template: string; payload: Record<string, unknown>; status: string }>
  const definir = (q: number, minimo?: number) =>
    poolSuper.query(
      'update public.insumos set quantidade_atual = $2, quantidade_minima = coalesce($3, quantidade_minima) where id = $1',
      [insumo, q, minimo ?? null],
    )

  beforeAll(async () => {
    const dono = await criarUsuario(cen)
    await poolSuper.query('update auth.users set email = $2 where id = $1', [dono, email])
    const conta = await criarConta(cen, dono)
    loja = await criarLoja(conta)
    insumo = (await poolSuper.query(
      `insert into public.insumos (loja_id, nome, unidade, quantidade_atual, quantidade_minima)
       values ($1,'Farinha Aviso','kg',10,2) returning id`, [loja],
    )).rows[0].id
  })
  afterAll(async () => {
    await poolSuper.query('delete from public.emails_outbox where para = $1', [email]).catch(() => {})
    await poolSuper.query('delete from public.movimentos_insumo where loja_id = $1', [loja]).catch(() => {})
    await limpar(cen)
    await fecharPools()
  })

  it('acima do mínimo: nenhum aviso', async () => {
    await definir(8)
    expect(await avisos()).toHaveLength(0)
  })

  it('cruzar o mínimo enfileira um e-mail ao dono, com insumo e saldos', async () => {
    await definir(2)
    const a = await avisos()
    expect(a).toHaveLength(1)
    expect(a[0]).toMatchObject({ para: email, template: 'estoque_minimo', status: 'agendado' })
    expect(a[0]!.payload).toMatchObject({ insumo: 'Farinha Aviso', unidade: 'kg' })
    expect(Number(a[0]!.payload.quantidade_atual)).toBe(2)
    expect(Number(a[0]!.payload.quantidade_minima)).toBe(2)
  })

  it('continuar abaixo do mínimo não avisa de novo', async () => {
    await definir(1)
    await definir(0)
    expect(await avisos()).toHaveLength(1)
  })

  it('repor e cruzar de novo gera um novo aviso', async () => {
    await definir(10)
    expect(await avisos()).toHaveLength(1)
    await definir(1)
    expect(await avisos()).toHaveLength(2)
  })

  it('subir o mínimo acima do saldo também conta como cruzamento', async () => {
    await definir(10)
    await definir(10, 20)
    expect(await avisos()).toHaveLength(3)
  })

  it('não envia WhatsApp: nenhum envio para a loja', async () => {
    const r = await poolSuper.query('select count(*)::int as n from public.envios where loja_id = $1', [loja])
    expect(r.rows[0].n).toBe(0)
  })

  it('dono sem e-mail: o saldo muda e nada é enfileirado', async () => {
    await poolSuper.query(
      `update auth.users set email = null where id = (select c.dono_user_id from public.lojas l join public.contas c on c.id = l.conta_id where l.id = $1)`,
      [loja],
    )
    await definir(50, 2)
    await definir(1)
    expect(await avisos()).toHaveLength(3)
    expect(Number((await poolSuper.query('select quantidade_atual::text as q from public.insumos where id = $1', [insumo])).rows[0].q)).toBe(1)
  })
})
