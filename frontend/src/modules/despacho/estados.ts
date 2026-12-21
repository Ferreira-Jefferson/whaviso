// Apresentacao do despacho: rotulos de veiculo e de status do pedido/corrida, e o estado de
// exibicao da corrida. Nada de regra de negocio: o que pode ou nao acontecer e decidido pela api
// (409/422 voltam como mensagem); aqui so se escolhe quais botoes mostrar.
import type { OrigemPedido, StatusPedido, TipoVeiculo } from '@/shared/contracts/_generated/enums'
import type { FormaPagamento } from '@/shared/contracts/_generated/caixa'
import type { CorridaSaida } from '@/shared/contracts/_generated/despacho'

export const ROTULO_VEICULO: Record<TipoVeiculo, string> = {
  moto: 'Moto',
  bicicleta: 'Bicicleta',
  carro: 'Carro',
  a_pe: 'A pé',
}

export const ROTULO_STATUS_PEDIDO: Record<StatusPedido, string> = {
  rascunho: 'Rascunho',
  novo: 'Novo',
  em_preparo: 'Em preparo',
  pronto: 'Pronto',
  saiu_entrega: 'Saiu para entrega',
  entregue: 'Entregue',
  problema: 'Com problema',
  cancelado: 'Cancelado',
}

export type EstadoCorrida = 'montando' | 'despachada' | 'concluida' | 'cancelada'

/** Corrida cancelada e `concluida` + `cancelada: true` no contrato (sem valor novo de enum). */
export function estadoDaCorrida(c: Pick<CorridaSaida, 'status' | 'cancelada'>): EstadoCorrida {
  return c.cancelada ? 'cancelada' : c.status
}

export const ROTULO_ESTADO_CORRIDA: Record<EstadoCorrida, string> = {
  montando: 'Montando',
  despachada: 'Em rota',
  concluida: 'Concluída',
  cancelada: 'Cancelada',
}

export const ROTULO_ORIGEM: Record<OrigemPedido, string> = { whatsapp: 'WhatsApp', ifood: 'iFood', manual: 'Manual', outro: 'Outra plataforma' }

const ROTULO_PAGAMENTO: Record<FormaPagamento, string> = {
  dinheiro: 'Dinheiro',
  credito: 'Cartão de crédito',
  debito: 'Cartão de débito',
  pix: 'Pix',
  outro: 'Outra forma',
}

/**
 * Texto de confirmação ao entregar a encomenda no balcão; null quando não precisa de pergunta.
 * Mesma regra do quadro de Pedidos (copiada: módulo não importa módulo). marcos-r12-001.
 */
export function avisoRetiradaEncomenda(
  p: { agendado_para: string | null; total_centavos: number; sinal_centavos: number; forma_pagamento: FormaPagamento | null },
  diaHoje: string,
  diaDaEncomenda: string | null,
  formatar: (c: number) => string,
): string | null {
  if (!p.agendado_para) return null
  const saldo = Math.max(0, p.total_centavos - p.sinal_centavos)
  const futura = diaDaEncomenda != null && diaDaEncomenda > diaHoje
  if (saldo === 0 && !futura) return null
  const partes: string[] = []
  if (futura) partes.push('A data desta encomenda ainda não chegou.')
  if (saldo > 0) {
    const forma = p.forma_pagamento ? ROTULO_PAGAMENTO[p.forma_pagamento] : 'forma não informada'
    partes.push(`Você recebeu os ${formatar(saldo)} que faltam (${forma})? Ao concluir, o saldo entra no caixa como pago. Se ainda não recebeu, deixe o pedido onde está.`)
  }
  return partes.join(' ')
}

interface DadosPagamento {
  fiado?: boolean
  forma_pagamento: FormaPagamento | null
  troco_para_centavos: number | null
  total_centavos: number
}

/** "Dinheiro, troco para R$ 100,00": o texto que o dono lê antes de passar a entrega ao motoboy. */
export function textoPagamento(p: DadosPagamento, formatar: (c: number) => string): string {
  if (p.fiado) return 'Fiado (paga depois): não cobrar na porta'
  if (!p.forma_pagamento) return 'Pagamento não informado'
  const base = ROTULO_PAGAMENTO[p.forma_pagamento]
  if (p.forma_pagamento === 'dinheiro' && p.troco_para_centavos != null) {
    return `${base}, troco para ${formatar(p.troco_para_centavos)}`
  }
  return base
}

/** Dinheiro com "troco para" menor que o total: a nota não paga o pedido e o dono precisa checar com o cliente. */
export function trocoInsuficiente(p: DadosPagamento): boolean {
  return p.forma_pagamento === 'dinheiro' && p.troco_para_centavos != null && p.troco_para_centavos < p.total_centavos
}

/** Troco que o motoboy leva. Null sem troco ou quando a nota não cobre o total. */
export function trocoALevar(p: DadosPagamento): number | null {
  if (p.forma_pagamento !== 'dinheiro' || p.troco_para_centavos == null) return null
  const t = p.troco_para_centavos - p.total_centavos
  return t > 0 ? t : null
}

/** Entrega fora da área e sem taxa: o dono confirma antes de sair. */
export const exigeConfirmarForaDaArea = (p: { fora_da_area: boolean; taxa_entrega_centavos: number }): boolean =>
  p.fora_da_area && p.taxa_entrega_centavos === 0

export type MotivoSemAviso = 'sem_numero' | 'sem_telefone'

/** Lê, da resposta de despachar ou sair, o motivo de o aviso ao motoboy não ter saído (ou null). */
export function motivoSemAviso(resposta: unknown): MotivoSemAviso | null {
  const v = (resposta as { aviso_motoboy_sem_envio?: unknown } | null | undefined)?.aviso_motoboy_sem_envio
  return v === 'sem_numero' || v === 'sem_telefone' ? v : null
}

/** Texto do alerta: o despacho valeu, mas o motoboy não foi avisado no WhatsApp. */
export function textoSemAviso(motivo: MotivoSemAviso): string {
  const porque = motivo === 'sem_numero' ? 'a loja não tem número de WhatsApp conectado' : 'o motoboy não tem telefone cadastrado'
  return `O despacho foi feito, mas o motoboy não recebeu o aviso no WhatsApp: ${porque}. Mande o link do motoboy a ele pelo celular.`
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
