// Texto do aviso da corrida ao motoboy, montado na hora de enviar (uma regra só, aqui).
// Segue a regra do link do motoboy (api, contas_pagar/link_motoboy.ts): a situação do pagamento
// vem da função dinheiro_do_pedido; fiado e pedido já pago nunca dizem "cobrar".
import { consultar, sql, type Executor } from '@whaviso/shared/db'

export interface PedidoDaCorrida {
  codigo: string
  ordem_parada: number | null
  logradouro: string | null
  numero: string | null
  complemento: string | null
  bairro: string | null
  referencia: string | null
  valor_motoboy_centavos: number | null
  forma_pagamento: string | null
  total_centavos: number
  troco_para_centavos: number | null
  situacao_pagamento: string
  falta_receber_centavos: number
  troco_centavos: number | null
  dinheiro_com_motoboy_centavos: number
}

export async function lerPedidosDaCorrida(exec: Executor, envioId: string): Promise<PedidoDaCorrida[]> {
  return consultar<PedidoDaCorrida>(exec, sql`select * from public.corrida_para_aviso(${envioId})`)
}

export const reais = (c: number): string => `R$ ${(c / 100).toFixed(2).replace('.', ',')}`

const vazio = (s: string | null): string | null => (s && s.trim() !== '' ? s.trim() : null)

export function enderecoDoPedido(p: PedidoDaCorrida): string {
  const rua = [vazio([p.logradouro, p.numero].filter(Boolean).join(' ')), vazio(p.complemento)]
    .filter(Boolean).join(', ')
  return [vazio(rua), vazio(p.bairro)].filter(Boolean).join(', ') || 'Sem endereço'
}

export function pagamentoDoPedido(p: PedidoDaCorrida): string {
  const s = p.situacao_pagamento
  if (s === 'fiado') return 'Fiado (paga depois), não cobrar na porta'
  if (s === 'pix_pago') return 'Pix já pago, não cobrar'
  if (s === 'quitado') return 'Já pago, não cobrar'
  switch (p.forma_pagamento) {
    case 'dinheiro':
      return p.troco_para_centavos != null && p.troco_para_centavos > p.total_centavos
        ? `Dinheiro, cobrar ${reais(p.total_centavos)}, troco para ${reais(p.troco_para_centavos)} (devolver ${reais(p.troco_para_centavos - p.total_centavos)})`
        : `Dinheiro, sem troco, cobrar ${reais(p.total_centavos)}`
    case 'credito': return `Cartão de crédito na entrega, cobrar ${reais(p.total_centavos)}`
    case 'debito': return `Cartão de débito na entrega, cobrar ${reais(p.total_centavos)}`
    case 'pix': return `Pix (total ${reais(p.total_centavos)})`
    default: return 'Combine com a loja'
  }
}

/** Variáveis do template `corrida.motoboy`. Vários pedidos: cada linha leva o código do pedido. */
export function variaveisDaCorrida(pedidos: PedidoDaCorrida[]): Record<string, string> {
  const varios = pedidos.length > 1
  const por = (f: (p: PedidoDaCorrida) => string) =>
    varios ? pedidos.map((p) => `${p.codigo}: ${f(p)}`).join('; ') : f(pedidos[0]!)
  const valor = pedidos.reduce((s, p) => s + (p.valor_motoboy_centavos ?? 0), 0)
  const temValor = pedidos.some((p) => p.valor_motoboy_centavos != null)
  const dinheiro = pedidos.reduce((s, p) => s + (p.situacao_pagamento === 'fiado' ? 0 : p.dinheiro_com_motoboy_centavos), 0)
  let pagamento = por(pagamentoDoPedido)
  if (varios && dinheiro > 0) pagamento += `; Dinheiro a devolver à loja no fim: ${reais(dinheiro)}`
  return {
    pedido_codigo: pedidos.map((p) => p.codigo).join(', '),
    endereco: por(enderecoDoPedido),
    referencia: por((p) => vazio(p.referencia) ?? 'Sem referência'),
    pagamento,
    valor_motoboy: temValor ? reais(valor) : 'A combinar',
  }
}
