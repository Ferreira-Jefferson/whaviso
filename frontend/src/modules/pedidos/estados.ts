// Apresentacao do kanban: rotulos, acao primaria por card e tom do tempo decorrido.
// A transicao em si e decidida pelo servidor (card.destinos); aqui so escolhemos o que destacar.
import type { ColunaKanban, PedidoCard } from '@/shared/contracts/_generated/pedidos'
import type { StatusPedido } from '@/shared/contracts/_generated/enums'
import { formatarCentavos, ROTULO_FORMA_PAGAMENTO, type FormaPagamentoChave } from '@/shared/format'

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

/** Uma linha da janela Mover: toda etapa do quadro aparece, mesmo a que o pedido não pode usar agora. */
export interface EtapaMover {
  status: ColunaKanban
  titulo: string
  /** 'sem_entregador': falta escolher quem leva, na tela Entregas. */
  situacao: 'atual' | 'livre' | 'sem_entregador'
  direcao: DestinoMover['direcao'] | null
}

/** Falta escolher quem leva: é o único motivo para a api não oferecer "Saiu para entrega" numa entrega. */
export function faltaEntregador(card: PedidoCard): boolean {
  return card.modalidade === 'entrega' && card.status !== 'saiu_entrega' && !card.destinos.includes('saiu_entrega')
}

/**
 * Todas as etapas do quadro, na ordem das colunas, para o dono escolher qualquer uma e ver onde o pedido está.
 * O que pode vem do servidor (card.destinos). Retirada não tem "Saiu para entrega".
 */
export function etapasMover(card: PedidoCard): EtapaMover[] {
  const livres = new Map(destinosMover(card).map((d) => [d.status, d]))
  return COLUNAS.flatMap((c): EtapaMover[] => {
    const titulo = c.chave === 'entregue' && card.modalidade === 'retirada' ? 'Cliente retirou' : c.titulo
    if (c.chave === card.status) return [{ status: c.chave, titulo, situacao: 'atual', direcao: null }]
    const livre = livres.get(c.chave)
    if (livre) return [{ status: c.chave, titulo, situacao: 'livre', direcao: livre.direcao }]
    if (c.chave === 'problema' && card.destinos.includes('problema')) return [{ status: c.chave, titulo, situacao: 'livre', direcao: null }]
    if (c.chave === 'saiu_entrega' && faltaEntregador(card)) return [{ status: c.chave, titulo, situacao: 'sem_entregador', direcao: null }]
    return []
  })
}

/** Por que o cartão não pode ser solto nesta coluna; null quando pode (ou quando já está nela). */
export function motivoNaoSoltar(card: PedidoCard, coluna: ColunaKanban): string | null {
  if (card.status === coluna || card.destinos.includes(coluna)) return null
  if (coluna === 'saiu_entrega') {
    return card.modalidade === 'retirada'
      ? `O pedido ${card.codigo} é de retirada: não sai para entrega.`
      : `Falta escolher quem entrega o pedido ${card.codigo}. Escolha o motoboy na tela Entregas.`
  }
  return `O pedido ${card.codigo} não pode ir para esta etapa agora.`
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

/** Sinal que a loja pede: percentual do total, centavo mais próximo (metade sobe). Espelha a api, que decide o valor. */
export const sinalDaEncomenda = (total: number, pct: number): number =>
  Math.min(total, Math.floor((total * pct + 50) / 100))

/** Valor em reais que não quebra entre o "R$" e o número quando o cartão é estreito. */
export const centavosSemQuebra = (centavos: number): string => formatarCentavos(centavos).replace(' ', '\u00a0')

/** Linha de sinal do card: "Falta receber" some quando o pedido já foi entregue. */
export function textoSinalDoCard(
  total: number, sinal: number, falta: number, status: string, formatar: (c: number) => string,
  formaDoRestante?: string | null,
): string {
  // A falta receber vem da api: o front só formata.
  if (status !== 'entregue') {
    return `Sinal ${formatar(sinal)} · Falta receber ${formatar(falta)}`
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
  card: { agendado_para?: string | null; falta_receber_centavos: number; forma_pagamento: FormaPagamentoChave | null },
  diaHoje: string,
  diaDaEncomenda: string | null,
  formatar: (c: number) => string,
): { saldo: number; futura: boolean; texto: string } | null {
  if (!card.agendado_para) return null
  const saldo = card.falta_receber_centavos
  const futura = diaDaEncomenda != null && diaDaEncomenda > diaHoje
  if (saldo === 0 && !futura) return null
  const partes: string[] = []
  if (futura) partes.push('A data desta encomenda ainda não chegou.')
  if (saldo > 0) {
    const forma = card.forma_pagamento ? ROTULO_FORMA_PAGAMENTO[card.forma_pagamento] : 'forma não informada'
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

