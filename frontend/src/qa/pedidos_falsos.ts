// QA harness (dev-only, fora do build de producao): quadro de pedidos falso que guarda a mudanca de etapa
// na memoria da aba (recarregar volta ao inicio). As regras espelham backend/apps/api/src/modules/pedidos/estados.ts:
// qualquer etapa para qualquer outra; retirada nao sai para entrega; entrega so sai com entregador.
import { ApiError } from '@/shared/api_client/errors'
import type { PedidoCard, PedidoKanbanSaida, PedidoStatusEntrada } from '@/shared/contracts/_generated/pedidos'

const COLUNAS = ['novo', 'em_preparo', 'pronto', 'saiu_entrega', 'entregue', 'problema', 'cancelado'] as const

const agora = Date.now()
const iso = (minAtras: number) => new Date(agora - minAtras * 60_000).toISOString()

function destinos(c: Pick<PedidoCard, 'status' | 'modalidade' | 'motoboy_nome'>): PedidoCard['destinos'] {
  return COLUNAS.filter((s) => s !== c.status && (s !== 'saiu_entrega' || (c.modalidade === 'entrega' && c.motoboy_nome !== null)))
}

function cartao(n: number, codigo: string, cliente: string, minAtras: number, over: Partial<PedidoCard> = {}): PedidoCard {
  return {
    id: `11111111-1111-4111-8111-${(1000 + n).toString(16).padStart(12, '0')}`,
    codigo,
    status: 'novo',
    origem: 'whatsapp',
    modalidade: 'entrega',
    total_centavos: 4890,
    qtd_itens: 2,
    cliente_nome: cliente,
    cliente_suspeito: false,
    cliente_suspeito_motivo: null,
    problema_motivo: null,
    problema_em: null,
    motoboy_nome: null,
    entrega_por_aplicativo: false,
    corrida_id: null,
    ordem_parada: null,
    zona_id: null,
    forma_pagamento: 'dinheiro',
    troco_para_centavos: null,
    observacao: null,
    endereco_resumo: null,
    agendado_para: null,
    sinal_centavos: 0,
    pago_online: false,
    situacao_pagamento: 'a_receber',
    falta_receber_centavos: 0,
    troco_centavos: null,
    dinheiro_com_motoboy_centavos: 0,
    troco_insuficiente: false,
    fora_da_area: false,
    itens: [],
    criado_em: iso(minAtras),
    entregue_em: null,
    destinos: [],
    ...over,
  }
}

let cartoes: PedidoCard[] = [
  cartao(1, '#1041', 'Mariana Lopes', 4, { total_centavos: 5890, qtd_itens: 3 }),
  cartao(2, '#1042', 'João Vitor', 11, { modalidade: 'retirada', total_centavos: 2990, qtd_itens: 1 }),
  cartao(3, '#1039', 'Paula Reis', 18, { status: 'em_preparo', motoboy_nome: 'Rafael (moto)', total_centavos: 7450, qtd_itens: 4 }),
  cartao(4, '#1037', 'Carlos Henrique', 34, { status: 'saiu_entrega', motoboy_nome: 'Rafael (moto)', total_centavos: 6120 }),
  cartao(5, '#1033', 'Luiza Martins', 62, { status: 'entregue', origem: 'ifood', motoboy_nome: 'Rafael (moto)', total_centavos: 3990, qtd_itens: 1, entregue_em: iso(20) }),
  cartao(6, '#1031', 'Pedro Alves', 75, { status: 'entregue', origem: 'manual', modalidade: 'retirada', total_centavos: 8800, qtd_itens: 5, entregue_em: iso(30) }),
  cartao(7, '#1029', 'Sônia Prado', 90, { status: 'problema', problema_motivo: 'Endereço não encontrado', problema_em: iso(40), total_centavos: 4500 }),
]

export function quadroFalso(): PedidoKanbanSaida {
  const colunas: PedidoKanbanSaida['colunas'] = {}
  for (const chave of COLUNAS) {
    colunas[chave] = { itens: cartoes.filter((c) => c.status === chave).map((c) => ({ ...c, destinos: destinos(c) })), proximoCursor: null }
  }
  return { colunas }
}

export function mudarEtapaFalsa(id: string, b: PedidoStatusEntrada): PedidoCard {
  const c = cartoes.find((x) => x.id === id)
  if (!c) throw new ApiError('nao_encontrado', 'Pedido não encontrado', 404)
  if (!destinos(c).includes(b.para)) throw new ApiError('transicao_invalida', 'Mudança de status não permitida', 409)
  if (c.status === 'entregue' && b.para !== 'problema' && b.para !== 'cancelado' && !b.confirmar_voltar_entregue) {
    throw new ApiError('confirmar_voltar_entregue', `O pedido ${c.codigo} já foi entregue. Voltar tira o pedido do caixa do dia e estorna o valor do acerto do motoboy. O estoque já baixado não volta. Confirme para continuar.`, 422)
  }
  const movido: PedidoCard = {
    ...c,
    status: b.para,
    problema_motivo: b.motivo ?? null,
    problema_em: b.motivo ? new Date().toISOString() : null,
    entregue_em: b.para === 'entregue' ? new Date().toISOString() : null,
  }
  cartoes = [movido, ...cartoes.filter((x) => x.id !== id)]
  return movido
}
