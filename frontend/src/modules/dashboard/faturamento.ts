import { formatarCentavos } from '@/shared/format'

/** A taxa de entrega fica numa linha à parte; o total mostra produtos, taxa e soma. */
export function detalheFaturamento(
  r: { taxa_entrega_centavos: number | null; faturamento_total_centavos: number | null; faturamento_realizado_centavos: number | null } | undefined,
): string {
  const partes = ['Produtos de pedidos entregues e do salão']
  if (r?.taxa_entrega_centavos) {
    partes.push(`Taxa de entrega: ${formatarCentavos(r.taxa_entrega_centavos)}`)
    if (r.faturamento_total_centavos != null) partes.push(`Total com a taxa: ${formatarCentavos(r.faturamento_total_centavos)}`)
  }
  return partes.join('. ')
}
