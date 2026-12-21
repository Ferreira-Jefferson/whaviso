// Opções que o cliente pode escolher em cada passo de lista, com o rótulo e os sinônimos que o casador
// único (@whaviso/shared/texto) usa. Os nodes e o service leem daqui: uma lista por passo, um casador.
// Nenhum node importa outro node; o dado compartilhado mora neste arquivo.
import type { OpcaoCasavel } from '@whaviso/shared/texto'
import { escolherBotao, escolherDaLista } from './entrada'
import {
  BOTAO_ENC_AGORA, BOTAO_ENC_DATA, BOTAO_END_NOVO, BOTAO_END_ULTIMO, BOTAO_PAG_CARTAO, BOTAO_PAG_DINHEIRO, BOTAO_PAG_PIX,
} from './ids'
import type { CardapioCtx, EntradaTurno, GrupoCtx } from './tipos'

export function opcoesPagamento(pixDisponivel: boolean): OpcaoCasavel[] {
  return [
    ...(pixDisponivel ? [{ id: BOTAO_PAG_PIX, textos: ['Pix', 'chave pix', 'qr code'] }] : []),
    { id: BOTAO_PAG_DINHEIRO, textos: ['Dinheiro', 'espécie', 'em mãos', 'na mão', 'cédula', 'nota'] },
    { id: BOTAO_PAG_CARTAO, textos: ['Cartão na entrega', 'cartão', 'crédito', 'débito', 'maquininha', 'máquina', 'cartão de crédito', 'cartão de débito'] },
  ]
}

export const OPCOES_TIPO_ENCOMENDA: readonly OpcaoCasavel[] = [
  { id: BOTAO_ENC_AGORA, textos: ['Para agora', 'agora', 'já', 'pra agora', 'imediato', 'hoje'] },
  { id: BOTAO_ENC_DATA, textos: ['Encomenda', 'outro dia', 'outra data', 'para outro dia', 'pra outro dia', 'agendar', 'data combinada'] },
]

export function opcoesEndereco(temUltimo: boolean): OpcaoCasavel[] {
  return [
    ...(temUltimo
      ? [{ id: BOTAO_END_ULTIMO, textos: ['Último endereço', 'último', 'mesmo endereço', 'o mesmo', 'mesmo', 'de sempre', 'endereço anterior', 'anterior'] }]
      : []),
    { id: BOTAO_END_NOVO, textos: ['Informar outro', 'outro', 'outro endereço', 'novo', 'novo endereço', 'diferente'] },
  ]
}

export const opcoesBairros = (bairros: readonly string[]): OpcaoCasavel[] => bairros.map((b) => ({ id: b, textos: [b] }))

export const opcoesCategorias = (cardapio: CardapioCtx): OpcaoCasavel[] =>
  cardapio.categorias.map((c) => ({ id: c.id, textos: [c.nome] }))

export const opcoesItens = (cardapio: CardapioCtx, categoriaId: string | null): OpcaoCasavel[] =>
  (cardapio.itensPorCategoria.get(categoriaId ?? '') ?? []).map((i) => ({ id: i.id, textos: [i.nome] }))

export const opcoesGrupo = (grupo: GrupoCtx): OpcaoCasavel[] => grupo.opcoes.map((o) => ({ id: o.id, textos: [o.nome] }))

/** Passo de lista do turno: a pergunta feita ao cliente e as opções que ele pode escolher. */
export interface PassoDeLista {
  readonly pergunta: string
  readonly opcoes: readonly OpcaoCasavel[]
  /** `botao`: a escolha vira o clique do botão. `pagamento`: ação sem volta, nunca vira clique sozinha. */
  readonly tipo: 'lista' | 'botao' | 'pagamento'
}

/** Opções do passo atual do cliente, ou null se o turno não é um passo de lista. */
export function passoDeLista(entrada: EntradaTurno): PassoDeLista | null {
  const { estado, cardapio } = entrada
  switch (estado.etapa) {
    case 'pedir_categoria':
      return estado.aguardando === null ? { pergunta: 'Qual categoria do cardápio o cliente quer ver?', opcoes: opcoesCategorias(cardapio), tipo: 'lista' } : null
    case 'montar_pedido': {
      if (estado.item_id === null) {
        return { pergunta: 'Qual item do cardápio o cliente quer pedir?', opcoes: opcoesItens(cardapio, estado.categoria_id), tipo: 'lista' }
      }
      const grupo = (cardapio.gruposPorItem.get(estado.item_id) ?? []).find((g) => g.id === estado.grupos_pendentes[0])
      return grupo ? { pergunta: `Qual opção de "${grupo.nome}" o cliente quer?`, opcoes: opcoesGrupo(grupo), tipo: 'lista' } : null
    }
    case 'endereco':
      if (estado.aguardando === 'endereco_bairro') return { pergunta: 'Para qual bairro é a entrega?', opcoes: opcoesBairros(entrada.zonasBairros), tipo: 'lista' }
      if (estado.aguardando === null) {
        return { pergunta: 'Usar o último endereço ou informar outro?', opcoes: opcoesEndereco(entrada.ultimoEnderecoId !== null), tipo: 'botao' }
      }
      return null
    case 'pagamento':
      return estado.aguardando === null
        ? { pergunta: 'Como o cliente prefere pagar?', opcoes: opcoesPagamento(entrada.pixDisponivel), tipo: 'pagamento' }
        : null
    case 'confirmar':
      return estado.aguardando === 'encomenda_tipo'
        ? { pergunta: 'O pedido é para agora ou é uma encomenda para outro dia?', opcoes: OPCOES_TIPO_ENCOMENDA, tipo: 'botao' }
        : null
    default:
      return null
  }
}

/**
 * Id escolhido pelo cliente no passo atual (clique, número ou texto que casa), ou null. É a mesma
 * resolução que os nodes usam: o service e o gate do harness consultam aqui antes de chamar a LLM.
 */
export function escolherNoTurno(entrada: EntradaTurno): string | null {
  const passo = passoDeLista(entrada)
  const { evento, estado } = entrada
  if (!passo) return escolherDaLista(evento, estado.apresentados)
  return passo.tipo === 'lista' ? escolherDaLista(evento, estado.apresentados, passo.opcoes) : escolherBotao(evento, passo.opcoes)
}
