// V5 (fase 1, Cida/Kenji/Patrícia): o envio sai pelo número da loja certa. Cliente da Meta FALSO:
// nunca chama a Meta. Cobre duas lojas da mesma conta, cada uma com o seu número, e o token que
// nunca aparece em log.
import { randomUUID, createHash } from 'node:crypto'
import { Writable } from 'node:stream'
import { afterAll, afterEach, describe, expect, it } from 'vitest'
import { FakeClienteWhats } from '@whaviso/shared/clientes'
import { criarLogger } from '@whaviso/shared/logger'
import { drenarEnvios } from '../src/modules/enviar'
import { bancoAcessivel, cifra, enfileirarTexto, fecharPools, lerEnvio, limpar, poolSuper, poolZap, semear } from './db'

const online = await bancoAcessivel()
const hex64 = () => createHash('sha256').update(randomUUID()).digest('hex')
const contas: string[] = []

interface EntradaTexto {
  numero: { phoneNumberId: string }
  para: string
  texto: string
}

/** Segunda loja na MESMA conta (caso do Kenji: duas lojas, um número por loja). */
async function segundaLoja(contaId: string, token: string, telefone: string) {
  const lojaId = randomUUID()
  const numeroId = randomUUID()
  const clienteId = randomUUID()
  const conversaId = randomUUID()
  await poolSuper.query('insert into public.lojas (id, conta_id, nome, ativo) values ($1,$2,$3,true)', [lojaId, contaId, 'Loja dois'])
  await poolSuper.query(
    `insert into public.numeros_whatsapp (id, loja_id, phone_number_id, waba_id, numero_hash, token_cifrado, status)
     values ($1,$2,$3,'waba-2',$4,$5,'conectado')`,
    [numeroId, lojaId, `pnid-${numeroId.slice(0, 8)}`, hex64(), cifra.cifrar(Buffer.from(token, 'utf8'))],
  )
  await poolSuper.query('insert into public.clientes (id, loja_id, telefone_hash, telefone_cifrado) values ($1,$2,$3,$4)', [
    clienteId, lojaId, hex64(), cifra.cifrar(Buffer.from(telefone, 'utf8')),
  ])
  await poolSuper.query(
    `insert into public.conversas (id, loja_id, numero_whatsapp_id, cliente_id, status, ultima_entrada_em)
     values ($1,$2,$3,$4,'ia',now())`,
    [conversaId, lojaId, numeroId, clienteId],
  )
  return { contaId, lojaId, numeroId, clienteId, conversaId }
}

const phoneNumberIdDe = async (numeroId: string) =>
  (await poolSuper.query<{ phone_number_id: string }>('select phone_number_id from public.numeros_whatsapp where id = $1', [numeroId])).rows[0]!.phone_number_id

afterEach(async () => {
  for (const id of contas.splice(0)) await limpar(id)
})
afterAll(fecharPools)

describe.skipIf(!online)('V5: envio pelo número da loja certa (Meta falsa)', () => {
  it('duas lojas da mesma conta: cada mensagem sai pelo número e pelo destino da própria loja', async () => {
    await poolSuper.query('delete from public.envios')
    const a = await semear({ token: 'EAAG-token-loja-A', telefone: '+5511911110001' })
    contas.push(a.contaId)
    const b = await segundaLoja(a.contaId, 'EAAG-token-loja-B', '+5511922220002')
    const idA = await enfileirarTexto(a, 'pedido da loja A')
    const idB = await enfileirarTexto(b, 'pedido da loja B')
    const whats = new FakeClienteWhats()
    const logs: string[] = []
    const destino = new Writable({ write(c: Buffer, _e, cb) { logs.push(c.toString('utf8')); cb() } })
    const logger = criarLogger('v5-numero', 'info', destino)

    const r = await drenarEnvios({ pool: poolZap, whats, cifra, logger, aleatorio: () => 0 })

    expect(r).toMatchObject({ reivindicados: 2, enviados: 2, falhas: 0 })
    const entradas = whats.chamadas.map((c) => c.entrada as EntradaTexto)
    const daA = entradas.find((e) => e.texto === 'pedido da loja A')!
    const daB = entradas.find((e) => e.texto === 'pedido da loja B')!
    expect(daA.numero.phoneNumberId).toBe(await phoneNumberIdDe(a.numeroId))
    expect(daA.para).toBe('+5511911110001')
    expect(daB.numero.phoneNumberId).toBe(await phoneNumberIdDe(b.numeroId))
    expect(daB.para).toBe('+5511922220002')
    expect(daA.numero.phoneNumberId).not.toBe(daB.numero.phoneNumberId)
    expect((await lerEnvio(idA)).status).toBe('enviado')
    expect((await lerEnvio(idB)).status).toBe('enviado')
    const todos = logs.join('\n')
    expect(todos).not.toContain('EAAG-token-loja')
    expect(todos).not.toContain('+55119')
  })

  it('envio da loja A que aponta o número da loja B não sai (número de outra loja)', async () => {
    await poolSuper.query('delete from public.envios')
    const a = await semear()
    contas.push(a.contaId)
    const b = await segundaLoja(a.contaId, 'EAAG-token-loja-B', '+5511922220002')
    const cruzado = await enfileirarTexto(a, 'cruzado', { numeroId: b.numeroId })
    const whats = new FakeClienteWhats()
    const logger = criarLogger('v5-numero', 'silent')

    const r = await drenarEnvios({ pool: poolZap, whats, cifra, logger, aleatorio: () => 0 })

    expect(r.enviados).toBe(0)
    expect(whats.chamadas).toHaveLength(0)
    expect((await lerEnvio(cruzado)).status).toBe('agendado')
  })
})
