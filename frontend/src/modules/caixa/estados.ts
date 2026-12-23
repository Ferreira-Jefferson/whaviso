// Apresentacao do caixa (PDV): rotulos das formas de pagamento e dos tipos de movimento,
// mais a configuracao visual de cada dialog de movimento (venda/sangria/suprimento).
// Nada de regra de negocio aqui: o saldo calculado e a diferenca sao decididos pelo servidor.
import type { FormaPagamento, TipoMovimentoCaixa } from '@/shared/contracts/_generated/caixa'

// Rótulos das formas: tabela única em shared/format (o caixa dizia "Crédito"; marcos-r12-007).
export { ROTULO_FORMA_PAGAMENTO as ROTULO_FORMA } from '@/shared/format'

/** Ordem de exibicao das formas de pagamento (vendas). */
export const FORMAS_PAGAMENTO: readonly FormaPagamento[] = ['dinheiro', 'credito', 'debito', 'pix', 'outro']

export const ROTULO_TIPO_MOVIMENTO: Record<TipoMovimentoCaixa, string> = {
  venda: 'Venda',
  sangria: 'Sangria',
  suprimento: 'Suprimento',
  ajuste: 'Ajuste',
}

/** Tipos de movimento que o operador lanca a mao nesta tela (o `ajuste` nasce do fechamento). */
export type TipoMovimentoManual = 'venda' | 'sangria' | 'suprimento'

export interface ConfigMovimento {
  titulo: string
  confirmar: string
  /** Aviso depois de registrar. */
  sucesso: string
  descricao: string
  rotuloValor: string
  /** Venda escolhe forma de pagamento; sangria/suprimento nao. */
  comForma: boolean
}

export const CONFIG_MOVIMENTO: Record<TipoMovimentoManual, ConfigMovimento> = {
  venda: {
    titulo: 'Registrar venda',
    confirmar: 'Registrar venda',
    sucesso: 'Venda registrada.',
    descricao: 'Lance uma venda e escolha a forma de pagamento.',
    rotuloValor: 'Valor da venda',
    comForma: true,
  },
  sangria: {
    titulo: 'Sangria',
    confirmar: 'Registrar sangria',
    sucesso: 'Sangria registrada.',
    descricao: 'Retirada de dinheiro da gaveta (sem venda).',
    rotuloValor: 'Valor retirado',
    comForma: false,
  },
  suprimento: {
    titulo: 'Suprimento',
    confirmar: 'Registrar suprimento',
    sucesso: 'Suprimento registrado.',
    descricao: 'Entrada de troco ou reforço na gaveta (sem venda).',
    rotuloValor: 'Valor adicionado',
    comForma: false,
  },
}

/**
 * Direcao do movimento na gaveta (apenas apresentacao, para sinal e cor na lista):
 * 'entrada' soma (venda, suprimento), 'saida' subtrai (sangria). O 'ajuste' nao entra
 * aqui: ele segue o sinal do proprio valor_centavos (pode ser + ou -).
 */
export const DIRECAO_MOVIMENTO: Record<'venda' | 'sangria' | 'suprimento', 'entrada' | 'saida'> = {
  venda: 'entrada',
  suprimento: 'entrada',
  sangria: 'saida',
}

/** Tom da diferenca de fechamento: zero = bateu, positivo = sobra, negativo = falta. */
export type TomDiferenca = 'exato' | 'sobra' | 'falta'

export function tomDaDiferenca(diferencaCentavos: number): TomDiferenca {
  if (diferencaCentavos === 0) return 'exato'
  return diferencaCentavos > 0 ? 'sobra' : 'falta'
}

export const ROTULO_DIFERENCA: Record<TomDiferenca, string> = {
  exato: 'O valor conferido bate com o esperado.',
  sobra: 'Sobra em relação ao esperado.',
  falta: 'Falta em relação ao esperado.',
}

/**
 * Aviso de antes da abertura. Separa o pedido entregue do sinal ou Pix recebido de encomenda ainda não
 * entregue: dizer "entregues" para o segundo grupo engana o dono.
 */
export function textoAntesDaAbertura(
  a: { qtd: number; total_centavos: number; qtd_entregues: number; total_entregues_centavos: number },
  formatar: (centavos: number) => string,
): string {
  const entregues = a.qtd_entregues
  const sinais = a.qtd - a.qtd_entregues
  const totalSinais = a.total_centavos - a.total_entregues_centavos
  const partes: string[] = []
  if (entregues > 0) {
    partes.push(
      `${entregues === 1 ? 'foi entregue 1 pedido' : `foram entregues ${entregues} pedidos`} (${formatar(a.total_entregues_centavos)})`,
    )
  }
  if (sinais > 0) {
    partes.push(
      `${sinais === 1 ? 'foi recebido o sinal de 1 pedido ainda não entregue' : `foram recebidos os sinais de ${sinais} pedidos ainda não entregues`} (${formatar(totalSinais)})`,
    )
  }
  return `Hoje, antes de abrir o caixa, ${partes.join(' e ')}.`
}

/** Aviso do diálogo Fechar caixa: mesma separação entre entregues e sinais do aviso de abertura. */
export function avisoFecharAntesDaAbertura(
  a: { qtd: number; total_centavos: number; qtd_entregues: number; total_entregues_centavos: number },
  formatar: (centavos: number) => string,
): string {
  return `${textoAntesDaAbertura(a, formatar)} Isso fica fora desta conta. Para contar, cancele e use o botão Incluir no caixa.`
}

/** Texto do fiado no resumo: o que foi marcado no turno, quanto disso já foi pago e o que ainda devem. */
export function textoFiado(
  r: { fiado_marcado_centavos: number; fiado_marcado_quitado_centavos: number; fiado_em_aberto_centavos: number; fiado_em_aberto_qtd: number },
  fmt: (c: number) => string,
): string {
  const quitado = r.fiado_marcado_quitado_centavos > 0 ? ` (${fmt(r.fiado_marcado_quitado_centavos)} já pagos)` : ''
  const n = r.fiado_em_aberto_qtd
  const qtd = n > 0 ? ` (${n} pedido${n === 1 ? '' : 's'})` : ''
  return `Fiado marcado neste turno: ${fmt(r.fiado_marcado_centavos)}${quitado}. Total que ainda devem: ${fmt(r.fiado_em_aberto_centavos)}${qtd}. O fiado só entra no recebido na baixa.`
}
