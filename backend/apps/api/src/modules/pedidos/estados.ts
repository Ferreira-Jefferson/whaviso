// Maquina de estados do pedido (funcoes PURAS, sem I/O). Hoje vive no modulo porque o kernel
// packages/shared esta fora do escopo desta entrega; a assinatura permite subir ao kernel
// (reuso pelo atendente) sem mudanca.
import type { ModalidadePedido, StatusPedido } from '@whaviso/shared/contracts'

const FLUXO: Record<StatusPedido, readonly StatusPedido[]> = {
  rascunho: ['novo'],
  novo: ['em_preparo', 'problema'],
  em_preparo: ['pronto', 'problema'],
  pronto: ['saiu_entrega', 'entregue', 'problema'],
  saiu_entrega: ['entregue', 'problema'],
  // Reclamação chega depois da entrega (marmita errada, item faltando): `problema` vale aqui também.
  entregue: ['problema'],
  problema: ['em_preparo', 'pronto', 'saiu_entrega', 'entregue'],
}

/**
 * true se `de -> para` e permitida para a modalidade. Todo pedido passa por `pronto` depois do
 * preparo. Retirada pula `saiu_entrega` (pronto -> entregue = "cliente retirou"); entrega nao pula
 * (pronto -> entregue e negado: tem que sair com motoboy). Sem retrocesso, exceto via `problema`
 * (retomada).
 */
export function podeTransicionar(
  de: StatusPedido,
  para: StatusPedido,
  modalidade: ModalidadePedido,
): boolean {
  if (!FLUXO[de].includes(para)) return false
  if (modalidade === 'retirada' && para === 'saiu_entrega') return false
  if (modalidade === 'entrega' && de === 'pronto' && para === 'entregue') return false
  return true
}

/** Destinos validos a partir de `de` (para o painel desenhar os botoes). */
export function destinosValidos(de: StatusPedido, modalidade: ModalidadePedido): StatusPedido[] {
  return FLUXO[de].filter((p) => podeTransicionar(de, p, modalidade))
}

/**
 * Destinos que o painel oferece. Igual a `destinosValidos`, mas entrega pronta so mostra
 * `saiu_entrega` quando ja tem motoboy: sem motoboy o dono atribui no despacho.
 */
export function destinosDoPedido(
  de: StatusPedido,
  modalidade: ModalidadePedido,
  temMotoboy: boolean,
): StatusPedido[] {
  const todos = destinosValidos(de, modalidade)
  return temMotoboy ? todos : todos.filter((p) => p !== 'saiu_entrega')
}

/** Sair para entrega exige motoboy atribuido, de qualquer origem (inclusive retomada de problema). */
export function exigeMotoboy(para: StatusPedido): boolean {
  return para === 'saiu_entrega'
}

/** `problema` exige motivo (o check do banco tambem obriga). */
export function motivoObrigatorio(para: StatusPedido): boolean {
  return para === 'problema'
}

/** Linha de itens so pode ser cancelada enquanto o pedido esta em novo/em_preparo. */
export function permiteCancelarLinha(status: StatusPedido): boolean {
  return status === 'novo' || status === 'em_preparo'
}
