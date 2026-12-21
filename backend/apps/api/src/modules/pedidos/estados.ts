// Maquina de estados do pedido (funcoes PURAS, sem I/O). Hoje vive no modulo porque o kernel
// packages/shared esta fora do escopo desta entrega; a assinatura permite subir ao kernel
// (reuso pelo atendente) sem mudanca.
import type { ModalidadePedido, StatusPedido } from '@whaviso/shared/contracts'

// Etapas do kanban. O dono leva o pedido para qualquer uma, nas duas direções (decisão de 15/12/2026).
const ETAPAS: readonly StatusPedido[] = ['novo', 'em_preparo', 'pronto', 'saiu_entrega', 'entregue', 'problema', 'cancelado']

/**
 * true se `de -> para` e permitida para a modalidade. Mover e livre, como kanban: qualquer etapa para
 * qualquer outra, para frente ou para tras. Excecoes: rascunho so vira `novo` (e ninguem volta a
 * rascunho) e retirada nao tem `saiu_entrega`. Os efeitos de voltar (caixa, acerto do motoboy)
 * ficam no servico, que pede confirmacao antes de desfazer uma entrega.
 */
export function podeTransicionar(
  de: StatusPedido,
  para: StatusPedido,
  modalidade: ModalidadePedido,
): boolean {
  if (de === para) return false
  if (de === 'rascunho') return para === 'novo'
  if (!ETAPAS.includes(para)) return false
  if (modalidade === 'retirada' && para === 'saiu_entrega') return false
  return true
}

/**
 * Voltar de `entregue` para uma etapa do fluxo desfaz a entrega: sai do caixa do dia e do acerto do
 * motoboy. `problema` e `cancelado` ficam de fora: reclamacao depois da entrega nao desfaz a entrega (o motoboy foi).
 */
export function desfazEntrega(de: StatusPedido, para: StatusPedido): boolean {
  return de === 'entregue' && para !== 'entregue' && para !== 'problema' && para !== 'cancelado'
}

/** Sair de `problema` ou `cancelado` para uma etapa do fluxo: se o pedido tinha sido entregue, o acerto do motoboy estorna. */
export function saiDeProblema(de: StatusPedido, para: StatusPedido): boolean {
  return (de === 'problema' || de === 'cancelado') && para !== 'problema' && para !== 'cancelado' && para !== 'entregue'
}

/** Destinos validos a partir de `de` (para o painel desenhar os botoes). */
export function destinosValidos(de: StatusPedido, modalidade: ModalidadePedido): StatusPedido[] {
  return ETAPAS.filter((p) => podeTransicionar(de, p, modalidade))
}

/**
 * Destinos que o painel oferece. Igual a `destinosValidos`, mas entrega pronta so mostra
 * `saiu_entrega` quando ja tem motoboy: sem motoboy o dono atribui no despacho.
 */
export function destinosDoPedido(
  de: StatusPedido,
  modalidade: ModalidadePedido,
  temEntregador: boolean,
): StatusPedido[] {
  const todos = destinosValidos(de, modalidade)
  return temEntregador ? todos : todos.filter((p) => p !== 'saiu_entrega')
}

/**
 * Sair para entrega exige entregador, de qualquer origem (inclusive retomada de problema): motoboy
 * atribuido ou entrega por aplicativo (entregador de app, sem motoboy proprio). Ver `temEntregador`.
 */
export function exigeMotoboy(para: StatusPedido): boolean {
  return para === 'saiu_entrega'
}

/** `problema` e `cancelado` exigem motivo. */
export function motivoObrigatorio(para: StatusPedido): boolean {
  return para === 'problema' || para === 'cancelado'
}

/** Linha de itens so pode ser cancelada enquanto o pedido esta em novo/em_preparo. */
export function permiteCancelarLinha(status: StatusPedido): boolean {
  return status === 'novo' || status === 'em_preparo'
}

/** O pedido tem quem leve: motoboy atribuido ou entrega por aplicativo (sem motoboy proprio). */
export function temEntregador(p: { motoboy_id: string | null; entrega_por_aplicativo: boolean }): boolean {
  return p.motoboy_id !== null || p.entrega_por_aplicativo
}
