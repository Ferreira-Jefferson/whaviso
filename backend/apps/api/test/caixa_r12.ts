// Cenário comum dos testes da rodada 12 do caixa: dono, loja, caixa aberto e criação de pedidos.
import { randomUUID } from 'node:crypto'
import {
  criarConta, criarLoja, criarMembro, criarUsuario, fecharPools, limpar, novoCenario, poolApi, poolSuper,
} from './db'
import { verificadorFake } from './app'
import { construirApp } from '../src/app'
import { envSchema } from '../src/env'
import { criarCaixaRoutes } from '../src/modules/caixa/routes'

export async function montarCenarioCaixa() {
  const cen = novoCenario()
  const dono = await criarUsuario(cen)
  const conta = await criarConta(cen, dono)
  const loja = await criarLoja(conta)
  await criarMembro(conta, dono, 'dono', null)
  const env = envSchema.parse({
    DATABASE_URL: 'postgres://ignorado', SUPABASE_URL: 'https://exemplo.supabase.co',
    APP_URL: 'http://localhost:5173', RATE_LIMIT_MAX: '100000',
  })
  const app = await construirApp({
    env: { ...env, RATE_LIMIT_DESLIGADO: true }, pool: poolApi, logger: false, verificador: verificadorFake,
    modulos: [{ prefixo: 'caixa', plugin: criarCaixaRoutes() }],
  })
  await app.ready()
  const chamar = (metodo: 'GET' | 'POST', url: string, payload?: unknown) =>
    app.inject({
      method: metodo, url: `/v1/caixa${url}`,
      headers: { authorization: `Bearer ${dono}`, 'x-loja-id': loja },
      payload: payload as object | undefined,
    })
  async function pedido(o: {
    total: number; status?: string; forma?: string | null; fiado?: boolean; baixa?: boolean; motoboy?: string | null; corrida?: string | null
  }): Promise<string> {
    const status = o.status ?? 'entregue'
    return (await poolSuper.query<{ id: string }>(
      `insert into public.pedidos (loja_id, codigo, status, modalidade, subtotal_centavos, total_centavos, forma_pagamento,
                                   fiado_em, fiado_baixa_em, fiado_baixa_forma, entregue_em, motoboy_id, corrida_id,
                                   problema_motivo)
       values ($1,$2,$3::status_pedido,'entrega',$4,$4,$5,
               case when $6 then now() end, case when $7 then now() end, case when $7 then 'dinheiro' end,
               case when $3 = 'entregue' then now() end, $8, $9,
               case when $3 = 'problema' then 'não estava' end)
       returning id`,
      [loja, `R${randomUUID().slice(0, 8)}`, status, o.total, o.forma === undefined ? 'dinheiro' : o.forma,
        o.fiado ?? false, o.baixa ?? false, o.motoboy ?? null, o.corrida ?? null],
    )).rows[0]!.id
  }
  async function encerrar() {
    await app.close()
    const lojaId = [loja]
    await poolSuper.query('delete from public.movimentos_caixa where loja_id = $1', lojaId).catch(() => {})
    await poolSuper.query('delete from public.caixas where loja_id = $1', lojaId).catch(() => {})
    await poolSuper.query('delete from public.pedidos where loja_id = $1', lojaId).catch(() => {})
    await poolSuper.query('delete from public.corridas where loja_id = $1', lojaId).catch(() => {})
    await poolSuper.query('delete from public.motoboys where loja_id = $1', lojaId).catch(() => {})
    await poolSuper.query('delete from public.eventos where loja_id = $1', lojaId).catch(() => {})
    await limpar(cen)
    await fecharPools()
  }
  return { chamar, pedido, encerrar, loja }
}
