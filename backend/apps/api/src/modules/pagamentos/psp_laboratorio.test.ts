// Asaas de laboratório: liga só por LABORATORIO_PERSONAS=1 fora de produção. Sem rede.
import { describe, it, expect, vi, afterEach } from 'vitest'
import type { EnvApiTipado as EnvApi } from '@whaviso/shared/config'
import { criarAsaasDoAmbiente } from './psp_cliente'
import { TOKEN_WEBHOOK_LABORATORIO, CHAVE_SUBCONTA_LABORATORIO } from './psp_laboratorio'

const ENV_REAL = {
  ASAAS_AMBIENTE: 'sandbox',
  ASAAS_WALLET_ID: 'wlt_whaviso',
  ASAAS_WEBHOOK_TOKEN: 'webhook-token-unit-0123456789abcdef',
} as unknown as EnvApi

const params = { meio: 'pix', valorCobradoCentavos: 5000, encargoWhavisoCentavos: 100, customerRef: 'cus_1', referencia: 'P-1' } as const

afterEach(() => vi.restoreAllMocks())

describe('Asaas do laboratório', () => {
  it('com a variável, cria cobrança e Pix sem tocar a rede e valida o token do webhook', async () => {
    const rede = vi.spyOn(globalThis, 'fetch')
    const psp = criarAsaasDoAmbiente({} as EnvApi, {}, { LABORATORIO_PERSONAS: '1' })
    expect(psp).not.toBeNull()
    const c = await psp!.criarCobranca({ chave: CHAVE_SUBCONTA_LABORATORIO }, params)
    expect(c.chargeRef).toMatch(/^pay_lab_/)
    expect(c.payload).toContain('br.gov.bcb.pix')
    expect(rede).not.toHaveBeenCalled()

    const corpo = JSON.stringify({ event: 'PAYMENT_RECEIVED', payment: { id: c.chargeRef, value: 50, netValue: 49.5 } })
    expect(psp!.interpretarWebhook(TOKEN_WEBHOOK_LABORATORIO, corpo)).toEqual({ chargeRef: c.chargeRef, pago: true, taxaPspCentavos: 50 })
    expect(psp!.interpretarWebhook('token-errado', corpo)).toBeNull()
  })

  it('sem a variável vale o provedor real: sem ambiente é null, com ambiente chama o transporte injetado', async () => {
    expect(criarAsaasDoAmbiente({} as EnvApi, {}, {})).toBeNull()
    const impl = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => new Response(JSON.stringify({ id: 'pay_real', payload: 'X' }), { status: 200 }))
    const psp = criarAsaasDoAmbiente(ENV_REAL, { fetchImpl: impl as unknown as typeof fetch, resolverDns: async () => ['93.184.216.34'] }, {})
    await psp!.criarCobranca({ chave: 'k' }, params)
    expect(impl).toHaveBeenCalled()
    expect(String(impl.mock.calls[0]?.[0])).toContain('api-sandbox.asaas.com')
  })

  it('em produção a variável do laboratório não liga o falso', () => {
    expect(criarAsaasDoAmbiente({} as EnvApi, {}, { LABORATORIO_PERSONAS: '1', NODE_ENV: 'production' })).toBeNull()
  })
})
