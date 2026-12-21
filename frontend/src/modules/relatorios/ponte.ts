import type { FaturamentoSaida } from '@/shared/contracts/_generated/relatorios'

type Sinal = '' | '+' | '-'
export interface LinhaPonte { chave: string; rotulo: string; valor: number; sinal: Sinal; destaque?: boolean }

/** As linhas na ordem da conta: faturamento, taxa à parte, total vendido e as parcelas até o caixa. */
export function linhasDaPonte(d: FaturamentoSaida): LinhaPonte[] {
  return [
    { chave: 'faturamento', rotulo: 'Faturamento (produtos, pedidos e salão)', valor: d.faturamento_centavos, sinal: '', destaque: true },
    { chave: 'taxa', rotulo: 'Taxa de entrega', valor: d.taxa_entrega_centavos, sinal: '+' },
    { chave: 'total', rotulo: 'Total vendido', valor: d.total_vendido_centavos, sinal: '', destaque: true },
    { chave: 'sinais', rotulo: 'Sinais recebidos de pedidos ainda não entregues', valor: d.sinais_centavos, sinal: '+' },
    { chave: 'diretas', rotulo: 'Vendas lançadas direto no caixa', valor: d.vendas_diretas_caixa_centavos, sinal: '+' },
    { chave: 'fiado-recebido', rotulo: 'Fiado recebido', valor: d.fiado_recebido_centavos, sinal: '+' },
    { chave: 'fiado-vendas', rotulo: 'Fiado das vendas do período, ainda não recebido', valor: d.fiado_das_vendas_centavos, sinal: '-' },
    { chave: 'devolver', rotulo: 'A devolver (pedidos cancelados ou com problema)', valor: d.a_devolver_centavos, sinal: '-' },
    { chave: 'caixa', rotulo: 'Entrada no caixa', valor: d.caixa_centavos, sinal: '', destaque: true },
  ]
}
