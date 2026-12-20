import { formatarDataHora } from '@/shared/format/data'

/** Rótulo da conta na lista: o nome sozinho se repete entre contas, então vai com as lojas e a data de criação.
 * A conta não tem código próprio; a data e hora de criação diferenciam contas de mesmo nome. */
export function rotuloConta(c: { nome: string; qtd_lojas: number; criado_em: string }): string {
  const lojas = c.qtd_lojas === 1 ? '1 loja' : `${c.qtd_lojas} lojas`
  return `${c.nome} (${lojas}, criada em ${formatarDataHora(c.criado_em)})`
}
