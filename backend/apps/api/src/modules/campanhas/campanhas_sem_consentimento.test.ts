// Variante "sem consentimento" da campanha (Patricia, promocoes): loja em que todos os clientes
// pediram para não receber marketing. A tela mostra por que o público é zero e o disparo não
// gasta o rascunho. O serviço de IA/Meta real nunca é chamado: a saída é só a outbox.
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { randomUUID, createHash } from 'node:crypto'
import {
  bancoAcessivel, criarConta, criarLoja, criarMembro, criarUsuario, fecharPools, limpar,
  novoCenario, poolApi, poolSuper,
} from '../../../test/db'
import { verificadorFake } from '../../../test/app'
import { construirApp } from '../../app'
import { envSchema } from '../../env'
import { campanhasRoutes } from './routes'

const online = await bancoAcessivel()
const d = online ? describe : describe.skip

d('campanhas: público só com quem recusou marketing', () => {
  const cen = novoCenario()
  let app: Awaited<ReturnType<typeof construirApp>>
  let dono = '', loja = '', numero = '', campanhaId = ''
  const clientes: string[] = []

  const chamar = (metodo: 'GET' | 'POST', url: string, payload?: unknown) =>
    app.inject({
      method: metodo, url: `/v1/campanhas${url}`,
      headers: { authorization: `Bearer ${dono}`, 'x-loja-id': loja },
      payload: payload as object | undefined,
    })

  beforeAll(async () => {
    dono = await criarUsuario(cen)
    const conta = await criarConta(cen, dono)
    loja = await criarLoja(conta)
    await criarMembro(conta, dono, 'dono', null)
    numero = randomUUID()
    await poolSuper.query(
      `insert into public.numeros_whatsapp (id, loja_id, phone_number_id, waba_id, status)
       values ($1,$2,$3,$4,'conectado')`, [numero, loja, `pn_${numero}`, `waba_${numero}`],
    )
    await poolSuper.query(
      `insert into public.templates (loja_id, chave, nome_meta, conteudo, variaveis, status_meta, ativo)
       values ($1,'camp.volta','camp_volta_sc',$2::jsonb,$3::jsonb,'aprovado',true)`,
      [loja, JSON.stringify({ texto: 'Oi! {{1}}' }), JSON.stringify(['cupom'])],
    )
    for (const nome of ['Ana', 'Bia', 'Caio']) {
      const id = randomUUID()
      clientes.push(id)
      await poolSuper.query(
        'insert into public.clientes (id, loja_id, telefone_hash, nome) values ($1,$2,$3,$4)',
        [id, loja, createHash('sha256').update(id).digest('hex'), nome],
      )
      await poolSuper.query(
        `insert into public.cliente_consentimento (loja_id, cliente_id, opt_out_marketing, opt_out_em, origem)
         values ($1,$2,true, now(), 'cliente_whatsapp')`, [loja, id],
      )
    }
    const env = envSchema.parse({
      DATABASE_URL: 'postgres://ignorado', SUPABASE_URL: 'https://exemplo.supabase.co',
      APP_URL: 'http://localhost:5173', RATE_LIMIT_MAX: '100000',
    })
    app = await construirApp({
      env: { ...env, RATE_LIMIT_DESLIGADO: true }, pool: poolApi, logger: false, verificador: verificadorFake,
      modulos: [{ prefixo: 'campanhas', plugin: campanhasRoutes }],
    })
    await app.ready()
    const r = await chamar('POST', '/', {
      nome: 'Volta 30 dias', template_chave: 'camp.volta', numero_whatsapp_id: numero,
      filtro: {}, variaveis: { cupom: 'VOLTA30' },
    })
    expect(r.statusCode, r.body).toBe(201)
    campanhaId = r.json().id
  })

  afterAll(async () => {
    await app?.close()
    await poolSuper.query('delete from public.eventos where loja_id = $1', [loja]).catch(() => {})
    await limpar(cen)
    await fecharPools()
  })

  it('prévia: público zero e os 3 clientes aparecem como "sem consentimento"', async () => {
    const r = await chamar('GET', `/${campanhaId}/destinatarios`)
    expect(r.statusCode, r.body).toBe(200)
    expect(r.json()).toMatchObject({ total: 0, sem_consentimento: 3 })
  })

  it('disparo recusa com 422 publico_vazio, não enfileira nada e a campanha segue em rascunho', async () => {
    const r = await chamar('POST', `/${campanhaId}/disparar`)
    expect(r.statusCode, r.body).toBe(422)
    expect(r.json().error.code).toBe('publico_vazio')
    const envios = await poolSuper.query(
      'select count(*)::int as n from public.campanha_envios where campanha_id = $1', [campanhaId],
    )
    expect(envios.rows[0].n).toBe(0)
    const det = await chamar('GET', `/${campanhaId}`)
    expect(det.json().status).toBe('rascunho')
  })

  it('quem volta a aceitar marketing entra no público e o disparo passa', async () => {
    await poolSuper.query(
      'update public.cliente_consentimento set opt_out_marketing = false, opt_out_em = null where cliente_id = $1',
      [clientes[0]],
    )
    const prev = await chamar('GET', `/${campanhaId}/destinatarios`)
    expect(prev.json()).toMatchObject({ total: 1, sem_consentimento: 2 })
    const r = await chamar('POST', `/${campanhaId}/disparar`)
    expect(r.statusCode, r.body).toBe(200)
    expect(r.json()).toMatchObject({ status: 'enfileirada', enfileirados: 1 })
  })
})
