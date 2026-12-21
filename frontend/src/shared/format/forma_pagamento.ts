// Tabela única dos rótulos das formas de pagamento: todas as telas leem daqui.
// "Fiado" não é forma de recebimento (o cliente paga depois), mas aparece na escolha do Entregue.
export type FormaPagamentoChave = 'dinheiro' | 'credito' | 'debito' | 'pix' | 'outro'

export const ROTULO_FORMA_PAGAMENTO: Record<FormaPagamentoChave, string> = {
  dinheiro: 'Dinheiro',
  credito: 'Cartão de crédito',
  debito: 'Cartão de débito',
  pix: 'Pix',
  outro: 'Outra forma',
}

export const ROTULO_FIADO = 'Fiado'

/** Ordem de exibição nas listas de escolha. */
export const FORMAS_PAGAMENTO_ORDEM: readonly FormaPagamentoChave[] = ['dinheiro', 'credito', 'debito', 'pix', 'outro']

/** Opções prontas para um Select ou grupo de botões. */
export const OPCOES_FORMA_PAGAMENTO: ReadonlyArray<{ value: FormaPagamentoChave; label: string }> =
  FORMAS_PAGAMENTO_ORDEM.map((k) => ({ value: k, label: ROTULO_FORMA_PAGAMENTO[k] }))
