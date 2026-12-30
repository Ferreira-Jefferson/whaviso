// Campanha já na fila não sai para quem recusou depois, seja pelo WhatsApp, seja pela ficha na loja.
// Aviso de pedido e as demais mensagens saem normalmente.
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { FakeClienteWhats } from '@whaviso/shared/clientes'
import { criarLogger } from '@whaviso/shared/logger'
import { drenarEnvios } from '../src/modules/enviar'
import { bancoAcessivel, cifra, enfileirarTexto, fecharPools, lerEnvio, limpar, poolSuper, poolZap, semear, type Cenario } from './db'

const online = await bancoAcessivel()
const contas: string[] = []

beforeAll(async () => {
  if (online) await poolSuper.query('delete from public.envios')
})
afterEach(async () => {
  while (contas.length) await limpar(contas.pop()!)
})
afterAll(fecharPools)

async function enfileirar(c: Cenario, chave: string): Promise<string> {
  const id = await enfileirarTexto(c, 'oi')
  await poolSuper.query('update public.envios set dedupe_chave = $2 where id = $1', [id, `${chave}:${id}`])
  return id
}

const consentimento = (c: Cenario, recusou: boolean, origem: 'painel' | 'cliente_whatsapp') =>
  poolSuper.query(
    `insert into public.cliente_consentimento (loja_id, cliente_id, opt_out_marketing, opt_out_em, origem)
     values ($1,$2,$3, now(), $4)`,
    [c.lojaId, c.clienteId, recusou, origem],
  )

const drenar = (whats: FakeClienteWhats) =>
  drenarEnvios({ pool: poolZap, whats, cifra, logger: criarLogger('teste-enviar', 'silent'), aleatorio: () => 0 })

describe.skipIf(!online)('ZAP-enviar: campanha na fila e consentimento', () => {
  it.each(['cliente_whatsapp', 'painel'] as const)('recusa (%s): a campanha é cancelada e o aviso do pedido sai', async (origem) => {
    const c = await semear()
    contas.push(c.contaId)
    const campanha = await enfileirar(c, 'campanha:x')
    const aviso = await enfileirar(c, 'pedido')
    await consentimento(c, true, origem)
    const whats = new FakeClienteWhats()

    const resumo = await drenar(whats)

    expect(resumo).toMatchObject({ reivindicados: 2, enviados: 1, cancelados: 1, falhas: 0 })
    expect(await lerEnvio(campanha)).toMatchObject({ status: 'cancelado', erro: 'cliente_recusou', wamid: null, enviado_em: null })
    expect((await lerEnvio(aviso)).status).toBe('enviado')
    expect(whats.chamadas).toHaveLength(1)
  })

  it('quem voltou a aceitar recebe a campanha', async () => {
    const c = await semear()
    contas.push(c.contaId)
    const campanha = await enfileirar(c, 'campanha:x')
    await consentimento(c, false, 'cliente_whatsapp')

    await drenar(new FakeClienteWhats())

    expect((await lerEnvio(campanha)).status).toBe('enviado')
  })
})
