// Apagar grupo de opções: só o grupo nunca usado sai (patricia-r3, grupo "Teste" que sobrou).
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { poolSuper } from '../../../test/db'
import { chamar, encerrar, montarMundo, online, type Mundo } from './test/apoio'

const d = online ? describe : describe.skip

d('cardapio: apagar grupo', () => {
  let m: Mundo
  beforeAll(async () => {
    m = await montarMundo()
  })
  afterAll(async () => {
    await encerrar(m)
  })

  const criarGrupo = async (nome: string) => {
    const r = await chamar(m, m.dono, m.lojaA, 'POST', '/grupos', {
      nome,
      opcoes: [{ nome: 'Uma' }, { nome: 'Outra' }],
    })
    expect(r.status).toBe(201)
    return r.corpo as { id: string; opcoes: { id: string }[] }
  }

  it('apaga grupo sem uso e ele some da lista', async () => {
    const g = await criarGrupo('Teste')
    const r = await chamar(m, m.dono, m.lojaA, 'DELETE', `/grupos/${g.id}`)
    expect(r.status).toBe(200)
    const lista = await chamar(m, m.dono, m.lojaA, 'GET', '/grupos')
    expect(lista.corpo.grupos.some((x: { id: string }) => x.id === g.id)).toBe(false)
    const n = await poolSuper.query('select count(*)::int as n from public.opcoes where grupo_id = $1', [g.id])
    expect(n.rows[0].n).toBe(0)
  })

  it('recusa apagar grupo já usado em pedido e orienta a desligar', async () => {
    const g = await criarGrupo('Mistura')
    const ped = await poolSuper.query(
      `insert into public.pedidos (loja_id, codigo, status, subtotal_centavos, total_centavos)
       values ($1, 'DEL1', 'novo', 1000, 1000) returning id`,
      [m.lojaA],
    )
    const it1 = await poolSuper.query(
      `insert into public.itens_pedido (pedido_id, loja_id, nome_snapshot, preco_unitario_centavos, quantidade, total_centavos)
       values ($1, $2, 'Marmita', 1000, 1, 1000) returning id`,
      [ped.rows[0].id, m.lojaA],
    )
    await poolSuper.query(
      `insert into public.itens_pedido_opcoes (item_pedido_id, loja_id, opcao_id, grupo_nome_snapshot, nome_snapshot)
       values ($1, $2, $3, 'Mistura', 'Uma')`,
      [it1.rows[0].id, m.lojaA, g.opcoes[0]!.id],
    )
    const r = await chamar(m, m.dono, m.lojaA, 'DELETE', `/grupos/${g.id}`)
    expect(r.status).toBe(422)
    expect(r.corpo.error.code).toBe('grupo_ja_usado')
    expect(r.corpo.error.message).toContain('desligue')
    const ainda = await chamar(m, m.dono, m.lojaA, 'GET', '/grupos')
    expect(ainda.corpo.grupos.some((x: { id: string }) => x.id === g.id)).toBe(true)
    // Desligar continua possível.
    const off = await chamar(m, m.dono, m.lojaA, 'PATCH', `/grupos/${g.id}`, { ativo: false })
    expect(off.status).toBe(200)
    expect(off.corpo.ativo).toBe(false)
  })

  it('recusa apagar grupo de outra loja e o atendente não apaga', async () => {
    const g = await criarGrupo('Alheio')
    const outra = await chamar(m, m.donoB, m.lojaB, 'DELETE', `/grupos/${g.id}`)
    expect(outra.status).toBe(404)
    const aten = await chamar(m, m.atendente, m.lojaA, 'DELETE', `/grupos/${g.id}`)
    expect(aten.status).toBe(403)
  })
})
