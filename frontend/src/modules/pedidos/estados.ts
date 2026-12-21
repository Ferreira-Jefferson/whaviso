// Apresentacao do kanban: rotulos, acao primaria por card e tom do tempo decorrido.
// A transicao em si e decidida pelo servidor (card.destinos); aqui so escolhemos o que destacar.
import type { ColunaKanban, PedidoCard } from '@/shared/contracts/_generated/pedidos'
import type { StatusPedido } from '@/shared/contracts/_generated/enums'

export const COLUNAS: readonly { chave: ColunaKanban; titulo: string; tituloCurto: string }[] = [
  { chave: 'novo', titulo: 'Novo', tituloCurto: 'Novo' },
  { chave: 'em_preparo', titulo: 'Em preparo', tituloCurto: 'Em preparo' },
  { chave: 'pronto', titulo: 'Pronto', tituloCurto: 'Pronto' },
  { chave: 'saiu_entrega', titulo: 'Saiu para entrega', tituloCurto: 'Saiu' },
  { chave: 'entregue', titulo: 'Entregue', tituloCurto: 'Entregue' },
  { chave: 'problema', titulo: 'Problema', tituloCurto: 'Problema' },
]

export const ROTULO_ACAO: Partial<Record<StatusPedido, string>> = {
  em_preparo: 'Preparar',
  pronto: 'Pronto',
  saiu_entrega: 'Saiu',
  entregue: 'Entregue',
}

/** Ordem de preferencia da acao principal: o proximo passo "para frente". */
const PREFERENCIA: readonly StatusPedido[] = ['em_preparo', 'pronto', 'saiu_entrega', 'entregue']

export interface AcoesCard {
  principal: StatusPedido | null
  /** Retomar (problema -> em preparo), quando o servidor permite. */
  retomar: boolean
  problema: boolean
}

/** Etapas em que o dono costuma ter trabalho, na ordem do fluxo. 'Problema' fica de fora. */
const ETAPAS_DE_TRABALHO = ['novo', 'em_preparo', 'pronto', 'saiu_entrega', 'entregue'] as const

/** Aba inicial: a primeira etapa com pedido. Sem nenhum pedido, fica em "Novo". */
export function primeiraColunaComPedido(contagem: Partial<Record<ColunaKanban, number>>): ColunaKanban {
  return ETAPAS_DE_TRABALHO.find((k) => (contagem[k] ?? 0) > 0) ?? 'novo'
}

/** Há algum pedido em "Novo" que a tela ainda não tinha visto? Compara ids, não a contagem. */
export function chegouPedidoNovo(antes: ReadonlySet<string>, agora: readonly string[]): boolean {
  return agora.some((id) => !antes.has(id))
}

/** Quem leva ou levou a entrega, para o card: motoboy, aplicativo ou só "Entrega". */
export function rotuloEntregador(card: Pick<PedidoCard, 'motoboy_nome' | 'entrega_por_aplicativo'>): string {
  if (card.entrega_por_aplicativo) return 'Entrega por aplicativo'
  return card.motoboy_nome ?? 'Entrega'
}

/** Linha do card de retirada concluída: quem buscou e a que horas. Null fora desse caso. */
export function textoRetirada(
  card: Pick<PedidoCard, 'status' | 'modalidade' | 'cliente_nome' | 'entregue_em'>,
  formatarHora: (iso: string) => string,
): string | null {
  if (card.status !== 'entregue' || card.modalidade !== 'retirada') return null
  const quem = card.cliente_nome ?? 'O cliente'
  return card.entregue_em ? `${quem} retirou às ${formatarHora(card.entregue_em)}` : `${quem} retirou`
}

/** Entrega pronta sem motoboy: so sai depois de atribuir o motoboy no despacho. */
export function aguardaMotoboy(card: PedidoCard): boolean {
  return card.status === 'pronto' && card.modalidade === 'entrega' && !card.destinos.includes('saiu_entrega')
}

/** O Mover tem o que mostrar: algum destino, ou o aviso de que a entrega pronta sai pelo despacho. */
export function temMover(card: PedidoCard): boolean {
  return destinosMover(card).length > 0 || aguardaMotoboy(card)
}

/** Rotulo da acao principal: na retirada, o ultimo passo e o cliente buscar o pedido. */
export function rotuloAcao(card: PedidoCard, status: StatusPedido): string {
  if (status === 'entregue' && card.modalidade === 'retirada') return 'Cliente retirou'
  return ROTULO_ACAO[status] ?? status
}

/** Pedido que saiu do fluxo (problema ou cancelado): mover é retomar. */
const foraDoFluxo = (s: StatusPedido) => s === 'problema' || s === 'cancelado'

export function acoesDoCard(card: PedidoCard): AcoesCard {
  const d = card.destinos
  const principal = PREFERENCIA.find((s) => d.includes(s) && !(foraDoFluxo(card.status) && s === 'em_preparo')) ?? null
  return {
    principal,
    retomar: foraDoFluxo(card.status) && d.includes('em_preparo'),
    problema: d.includes('problema'),
  }
}

/** Ordem fisica das etapas (inclui rascunho): base para dizer se um destino avanca ou volta. */
const ORDEM_STATUS: readonly StatusPedido[] = ['rascunho', 'novo', 'em_preparo', 'pronto', 'saiu_entrega', 'entregue', 'problema', 'cancelado']

export interface DestinoMover {
  status: ColunaKanban
  titulo: string
  /** 'retomar': pedido com problema volta ao fluxo (nao e "voltar" nem "avancar"). */
  direcao: 'frente' | 'tras' | 'retomar'
}

/**
 * Destinos de movimentacao do card, em ordem de coluna, com a direcao relativa ao status atual.
 * Exclui 'problema' (tem fluxo proprio, exige motivo). A validade vem do servidor (card.destinos),
 * entao inclui qualquer etapa, para frente ou para tras (Mover livre, como kanban).
 */
export function destinosMover(card: PedidoCard): DestinoMover[] {
  const atual = ORDEM_STATUS.indexOf(card.status)
  return COLUNAS.filter((c) => c.chave !== 'problema' && card.destinos.includes(c.chave)).map((c) => ({
    status: c.chave,
    // Na retirada o último passo é o cliente buscar: "Entregue" não faz sentido para o dono.
    titulo: c.chave === 'entregue' && card.modalidade === 'retirada' ? 'Cliente retirou' : c.titulo,
    direcao: foraDoFluxo(card.status) ? 'retomar' : ORDEM_STATUS.indexOf(c.chave) < atual ? 'tras' : 'frente',
  }))
}

export type TomTempo = 'normal' | 'atencao' | 'urgente'

/** Limites (min) para destacar pedidos parados. So em novo/em_preparo; e apenas apresentacao. */
const LIMITES: Partial<Record<StatusPedido, readonly [number, number]>> = {
  novo: [10, 20],
  em_preparo: [20, 40],
}

export function tomDoTempo(status: StatusPedido, minutos: number): TomTempo {
  const l = LIMITES[status]
  if (!l) return 'normal'
  if (minutos >= l[1]) return 'urgente'
  if (minutos >= l[0]) return 'atencao'
  return 'normal'
}

export function minutosDesde(iso: string, agora: number): number {
  return Math.max(0, Math.floor((agora - new Date(iso).getTime()) / 60000))
}

export function rotuloTempo(minutos: number, entregue: boolean): string {
  if (minutos < 1) return entregue ? 'agora' : 'agora'
  if (minutos < 60) return entregue ? `há ${minutos} min` : `${minutos} min`
  const h = Math.floor(minutos / 60)
  return entregue ? `há ${h} h` : `${h} h ${minutos % 60} min`
}

export const ROTULO_ORIGEM = { whatsapp: 'WhatsApp', ifood: 'iFood', manual: 'Manual', outro: 'Outra plataforma' } as const

export const ROTULO_PAGAMENTO = {
  dinheiro: 'Dinheiro',
  credito: 'Cartão de crédito',
  debito: 'Cartão de débito',
  pix: 'Pix',
  outro: 'Outra forma',
} as const

interface DadosPagamento {
  forma_pagamento: keyof typeof ROTULO_PAGAMENTO | null
  troco_para_centavos: number | null
  fiado?: boolean
  total_centavos: number
}

/** "Dinheiro, troco para R$ 50,00": o texto que o dono e o motoboy leem para levar o troco certo. */
export function textoPagamento(p: DadosPagamento, formatar: (c: number) => string): string {
  if (p.fiado) return 'Fiado (paga depois)'
  if (!p.forma_pagamento) return 'Pagamento não informado'
  const base = ROTULO_PAGAMENTO[p.forma_pagamento]
  if (p.forma_pagamento === 'dinheiro' && p.troco_para_centavos != null) {
    return `${base}, troco para ${formatar(p.troco_para_centavos)}`
  }
  return base
}

/** Troco a devolver ao cliente. Null quando nao ha troco ou o valor nao cobre o total. */
export function trocoADevolver(p: DadosPagamento): number | null {
  if (p.forma_pagamento !== 'dinheiro' || p.troco_para_centavos == null) return null
  const t = p.troco_para_centavos - p.total_centavos
  return t > 0 ? t : null
}

/** Dinheiro com "troco para" menor que o total: a nota não paga o pedido e o dono precisa checar com o cliente. */
export function trocoInsuficiente(p: DadosPagamento): boolean {
  return p.forma_pagamento === 'dinheiro' && p.troco_para_centavos != null && p.troco_para_centavos < p.total_centavos
}

/** Sinal que a loja pede: percentual do total, centavo mais próximo (metade sobe). Espelha a api, que decide o valor. */
export const sinalDaEncomenda = (total: number, pct: number): number =>
  Math.min(total, Math.floor((total * pct + 50) / 100))

/**
 * Falta receber de uma encomenda com sinal. Pedido entregue ou retirado já foi pago por inteiro
 * (o restante entra no caixa na entrega), então não falta nada.
 */
export const saldoDoPedido = (total: number, sinal: number, status?: string): number =>
  status === 'entregue' ? 0 : Math.max(0, total - sinal)

/** Linha de sinal do card: "Falta receber" some quando o pedido já foi entregue. */
export function textoSinalDoCard(
  total: number, sinal: number, status: string, formatar: (c: number) => string,
  formaDoRestante?: string | null,
): string {
  if (status !== 'entregue') {
    return `Sinal ${formatar(sinal)} · Falta receber ${formatar(saldoDoPedido(total, sinal))}`
  }
  // "Pago por inteiro" só vale quando o restante tem forma de pagamento. Sem forma, o dono ainda
  // não disse como recebeu o restante: o card diz isso em vez de afirmar que está tudo pago.
  const resto = Math.max(0, total - sinal)
  if (resto > 0 && formaDoRestante === null) {
    return `Sinal ${formatar(sinal)} · Restante ${formatar(resto)} sem forma de pagamento registrada`
  }
  return `Sinal ${formatar(sinal)} · Pago por inteiro`
}

/**
 * Nome de quem marcou o pedido, a partir do e-mail (o cadastro de membros não guarda nome).
 * "ana.souza@x.com" vira "Ana Souza". Parte local com número ou sinal estranho: devolve o e-mail.
 */
export function nomeDeQuemMarcou(email: string): string {
  const local = email.split('@')[0] ?? ''
  if (!/^[a-zà-ú]+([._-][a-zà-ú]+)*$/i.test(local)) return email
  return local
    .split(/[._-]/)
    .map((t) => t.charAt(0).toUpperCase() + t.slice(1).toLowerCase())
    .join(' ')
}

/** Texto de confirmação ao concluir encomenda; null quando concluir não exige pergunta. */
export function avisoConclusaoEncomenda(
  card: { agendado_para?: string | null; total_centavos: number; sinal_centavos: number; forma_pagamento: keyof typeof ROTULO_PAGAMENTO | null },
  diaHoje: string,
  diaDaEncomenda: string | null,
  formatar: (c: number) => string,
): { saldo: number; futura: boolean; texto: string } | null {
  if (!card.agendado_para) return null
  const saldo = Math.max(0, card.total_centavos - card.sinal_centavos)
  const futura = diaDaEncomenda != null && diaDaEncomenda > diaHoje
  if (saldo === 0 && !futura) return null
  const partes: string[] = []
  if (futura) partes.push('A data desta encomenda ainda não chegou.')
  if (saldo > 0) {
    const forma = card.forma_pagamento ? ROTULO_PAGAMENTO[card.forma_pagamento] : 'forma não informada'
    partes.push(`Você recebeu os ${formatar(saldo)} que faltam (${forma})? Ao concluir, o saldo entra no caixa como pago. Se ainda não recebeu, deixe o pedido onde está.`)
  }
  return { saldo, futura, texto: partes.join(' ') }
}

export function somarDias(dia: string, n: number): string {
  return new Date(new Date(`${dia}T12:00:00Z`).getTime() + n * 86_400_000).toISOString().slice(0, 10)
}

/** Segunda a domingo (AAAA-MM-DD) da semana que contem `dia`, em dias de negocio. */
export function semanaDe(dia: string): { de: string; ate: string } {
  const dow = (new Date(`${dia}T12:00:00Z`).getUTCDay() + 6) % 7 // segunda = 0
  const de = somarDias(dia, -dow)
  return { de, ate: somarDias(de, 6) }
}

/**
 * Selo do Pix no cartão. "Pix pago" só quando o banco confirmou e não sobra saldo; confirmado com saldo a receber vira "Pix parcial". Com sinal recebido, o selo fala do
 * saldo: o sinal já entrou. Sinal que cobre o total não leva selo.
 */
export function seloDoPix(
  p: { pago_online: boolean; forma_pagamento: string | null; sinal_centavos: number; total_centavos: number },
): string | null {
  // Pix confirmado que não cobre o total (encomenda com saldo): não é "pago".
  if (p.pago_online) return p.sinal_centavos > 0 && p.sinal_centavos < p.total_centavos ? 'Pix parcial' : 'Pix pago'
  if (p.forma_pagamento !== 'pix') return null
  if (p.sinal_centavos <= 0) return 'Pix a confirmar'
  return p.sinal_centavos >= p.total_centavos ? null : 'Pix do saldo a confirmar'
}
