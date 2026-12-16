// Asaas falso do laboratório das personas. O ClienteAsaas real continua de pé (token do webhook,
// leitura do evento, split): só o transporte HTTP é trocado por um fetch que responde na memória,
// sem rede e sem Pix real. Liga só quando laboratorioLigado() (LABORATORIO_PERSONAS=1 fora de produção).
import { randomBytes } from 'node:crypto'

/** Token padrão do webhook no laboratório quando o subir.sh não define ASAAS_WEBHOOK_TOKEN. */
export const TOKEN_WEBHOOK_LABORATORIO = 'laboratorio-personas-token-webhook-asaas-0001'

/** Chave de mentira de uma subconta de laboratório. */
export const CHAVE_SUBCONTA_LABORATORIO = 'chave-asaas-laboratorio-personas'

/** DNS falso: o fetchSeguro exige um IP público, e nenhum pacote sai da máquina. */
export const dnsLaboratorio = async (): Promise<string[]> => ['93.184.216.34']

/** fetch do Asaas: `POST /payments` devolve um id novo e `GET /payments/:id/pixQrCode` um copia-e-cola fixo. */
export function criarFetchAsaasLaboratorio(): typeof fetch {
  const json = (corpo: unknown, status = 200) =>
    new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } })
  return (async (entrada: Parameters<typeof fetch>[0], init?: RequestInit) => {
    const url = new URL(typeof entrada === 'string' || entrada instanceof URL ? entrada : entrada.url)
    const metodo = (init?.method ?? 'GET').toUpperCase()
    if (metodo === 'POST' && url.pathname.endsWith('/payments')) {
      const id = `pay_lab_${randomBytes(6).toString('hex')}`
      return json({ id, invoiceUrl: `https://sandbox.asaas.com/i/${id}` })
    }
    const qr = /\/payments\/([^/]+)\/pixQrCode$/.exec(url.pathname)
    if (metodo === 'GET' && qr) {
      return json({ payload: `00020126580014br.gov.bcb.pix0136laboratorio-${qr[1]}5204000053039865802BR5909WHAVISO6009SAO PAULO62070503***6304ABCD` })
    }
    return json({ errors: [{ description: 'rota não existe no Asaas de laboratório' }] }, 404)
  }) as typeof fetch
}
