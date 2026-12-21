// GERADO POR scripts/gen_contracts a partir de backend/packages/shared/src/contracts/eventos.ts.
// NAO EDITAR A MAO: rode `npm run gen:contracts` no backend.

import { z } from 'zod'
import { UuidSchema, DataHoraIso } from './primitivos'
import { statusPedido, direcaoMensagem, autorMensagem, statusConversa } from './enums'

// Eventos de domínio e canais de realtime (F1). O realtime da api é SSE sobre
// `LISTEN/NOTIFY` do Postgres (F5); o front (F6) consome estes payloads. Regra dura:
// o payload NUNCA carrega PII (telefone, token, chave, nome/endereço do cliente, conteúdo
// da mensagem). O canal é lido pelo navegador; dado ao vivo e sensível não trafega aqui,
// o front busca o detalhe por endpoint autenticado quando precisa. Schemas `strict`
// rejeitam qualquer chave desconhecida, então um payload com `telefone` é recusado.

export const EventoPedidoAtualizado = z
  .object({ pedido_id: UuidSchema, loja_id: UuidSchema, status: statusPedido })
  .strict()
export type EventoPedidoAtualizado = z.infer<typeof EventoPedidoAtualizado>

// Sinaliza que chegou/saiu mensagem numa conversa; sem o conteúdo nem o telefone.
export const EventoConversaMensagem = z
  .object({
    conversa_id: UuidSchema,
    loja_id: UuidSchema,
    direcao: direcaoMensagem,
    autor: autorMensagem,
  })
  .strict()
export type EventoConversaMensagem = z.infer<typeof EventoConversaMensagem>

export const EventoConversaHandoff = z
  .object({
    conversa_id: UuidSchema,
    loja_id: UuidSchema,
    status: statusConversa,
    /** Por que o robô passou a conversa para uma pessoa, quando não foi pedido do cliente. */
    motivo: z.enum(['cliente_suspeito']).optional(),
  })
  .strict()
export type EventoConversaHandoff = z.infer<typeof EventoConversaHandoff>

// Sinaliza que o dinheiro do caixa mudou por um caminho fora do pedido (ex.: comanda do salão
// fechada). O front refaz as consultas do caixa; o valor vem do endpoint autenticado.
export const EventoCaixaAtualizado = z
  .object({ caixa_id: UuidSchema, loja_id: UuidSchema })
  .strict()
export type EventoCaixaAtualizado = z.infer<typeof EventoCaixaAtualizado>

// O cargo ou o acesso de uma pessoa mudou na loja. O hub entrega só a ela (user_id), nunca aos
// demais da loja; o front invalida a grade de permissões ao receber. Sem e-mail, nome nem cargo.
export const EventoAcessoAlterado = z
  .object({ user_id: UuidSchema, loja_id: UuidSchema })
  .strict()
export type EventoAcessoAlterado = z.infer<typeof EventoAcessoAlterado>

// Mapa tipo-do-evento -> schema do payload. Fonte única do contrato de realtime: o
// produtor (api) valida contra ele antes do NOTIFY; o consumidor (front) contra o mesmo.
export const CANAIS_REALTIME = {
  'pedido.atualizado': EventoPedidoAtualizado,
  'conversa.mensagem': EventoConversaMensagem,
  'conversa.handoff': EventoConversaHandoff,
  'caixa.atualizado': EventoCaixaAtualizado,
  'acesso.alterado': EventoAcessoAlterado,
} as const

export const tipoEvento = z.enum([
  'pedido.atualizado',
  'conversa.mensagem',
  'conversa.handoff',
  'caixa.atualizado',
  'acesso.alterado',
])
export type TipoEvento = z.infer<typeof tipoEvento>

// Envelope genérico de um evento de domínio no barramento (auditoria/realtime).
export const EventoDominio = z
  .object({
    tipo: tipoEvento,
    loja_id: UuidSchema,
    ocorrido_em: DataHoraIso,
    payload: z.record(z.string(), z.unknown()),
  })
  .strict()
export type EventoDominio = z.infer<typeof EventoDominio>

/** Valida um payload contra o schema do seu canal de realtime. */
export function validarEvento(tipo: TipoEvento, payload: unknown) {
  return CANAIS_REALTIME[tipo].safeParse(payload)
}
