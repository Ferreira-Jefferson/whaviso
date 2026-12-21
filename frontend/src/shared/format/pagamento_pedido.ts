// Texto do pagamento de um pedido. O front só formata: a situação, o troco e o que falta
// receber vêm da api (função dinheiro_do_pedido), nunca são calculados aqui.
import { ROTULO_FORMA_PAGAMENTO, type FormaPagamentoChave } from './forma_pagamento'

export type SituacaoPagamento =
  | 'fiado' | 'pix_pago' | 'pix_parcial' | 'pix_a_confirmar' | 'pix_saldo_a_confirmar' | 'quitado' | 'a_receber'

interface DadosTexto {
  forma_pagamento: FormaPagamentoChave | null
  troco_para_centavos: number | null
  situacao_pagamento: SituacaoPagamento
}

/** "Dinheiro, troco para R$ 50,00": o texto que o dono e o motoboy leem para levar o troco certo. */
export function textoPagamento(p: DadosTexto, formatar: (c: number) => string): string {
  if (p.situacao_pagamento === 'fiado') return 'Fiado (paga depois): não cobrar na porta'
  if (!p.forma_pagamento) return 'Pagamento não informado'
  const base = ROTULO_FORMA_PAGAMENTO[p.forma_pagamento]
  if (p.forma_pagamento === 'dinheiro' && p.troco_para_centavos != null) {
    return `${base}, troco para ${formatar(p.troco_para_centavos)}`
  }
  return base
}

const SELO: Partial<Record<SituacaoPagamento, string>> = {
  pix_pago: 'Pix pago',
  pix_parcial: 'Pix parcial',
  pix_a_confirmar: 'Pix a confirmar',
  pix_saldo_a_confirmar: 'Pix do saldo a confirmar',
}

/** Selo do Pix no cartão, a partir da situação que a api devolve. Null quando não há selo. */
export const seloDaSituacao = (s: SituacaoPagamento): string | null => SELO[s] ?? null

/** Fiado e Pix pago já dizem como o pedido fecha: o Entregue não pergunta a forma. */
export const precisaPerguntarForma = (s: SituacaoPagamento): boolean =>
  s !== 'fiado' && s !== 'pix_pago'
