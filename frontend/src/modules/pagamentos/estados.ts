// Rotulos e tons dos pagamentos (status vem do servidor; o cliente nao decide expiracao).
import type { StatusPagamento } from '@/shared/contracts/_generated/enums'

export const ROTULO_STATUS: Record<StatusPagamento, string> = {
  pendente: 'Aguardando Pix',
  pago: 'Pago',
  expirado: 'Expirado',
  cancelado: 'Cancelado',
}

export const TOM_STATUS: Record<StatusPagamento, 'atencao' | 'sucesso' | 'neutro' | 'erro'> = {
  pendente: 'atencao',
  pago: 'sucesso',
  expirado: 'neutro',
  cancelado: 'erro',
}

/** Referência do pedido: o código que a loja usa; sem código, o fim do UUID como id curto. */
export function refPedido(pedidoId: string, codigo?: string | null): string {
  return codigo || pedidoId.slice(-6).toUpperCase()
}
