// GERADO POR scripts/gen_contracts a partir de backend/packages/shared/src/contracts/pedidos.ts.
// NAO EDITAR A MAO: rode `npm run gen:contracts` no backend.

// Contratos de borda do modulo pedidos (fonte unica; o codegen reemite para o front).
// Preco NUNCA entra: so o servidor calcula. Dinheiro em centavos.
import { z } from 'zod'
import { camposDinheiroDoPedido, Centavos, DataHoraIso, UuidSchema } from './primitivos'
import { modalidadePedido, origemPedido, statusPedido } from './enums'
// Mesma lista de formas do caixa (TEXT+CHECK no banco, nao pg_enum): fonte unica no produto.
import { formaPagamento } from './caixa'

const texto = (max: number) => z.string().trim().min(1).max(max)

export const PedidoItemEntrada = z.strictObject({
  item_id: UuidSchema,
  quantidade: z.number().int().min(1).max(99),
  opcoes_ids: z.array(UuidSchema).max(40).default([]),
  observacao: texto(300).nullable().optional(),
})

export const PedidoCriarManualEntrada = z.strictObject({
  cliente_id: UuidSchema,
  modalidade: modalidadePedido,
  endereco_id: UuidSchema.optional(),
  taxa_entrega_centavos: Centavos.default(0),
  observacao: texto(500).nullable().optional(),
  // Forma de pagamento e troco opcionais no cadastro manual (troco so com 'dinheiro', validado no
  // servidor e no banco). O carimbo sai na comanda e no despacho para o motoboy.
  forma_pagamento: formaPagamento.optional(),
  troco_para_centavos: Centavos.optional(),
  // Fiado: o cliente paga depois. O pedido nasce marcado como fiado (entra em "quem deve" no caixa)
  // e fica sem forma de pagamento ate a baixa. Nao combina com forma nem troco.
  fiado: z.boolean().optional(),
  itens: z.array(PedidoItemEntrada).min(1).max(60),
  // Encomenda: instante (ISO com offset) em que o cliente quer receber/retirar. A api confere a
  // antecedencia minima da loja (agendamento_config). Ausente = pedido imediato.
  agendado_para: z.iso.datetime({ offset: true }).optional(),
  // Sinal ja recebido, em centavos (nunca maior que o total). Ausente = 0.
  sinal_centavos: Centavos.optional(),
  // Forma do sinal recebido (dinheiro, Pix, cartão). Ausente = dinheiro. O caixa conta o sinal nessa forma.
  sinal_forma: formaPagamento.optional(),
  // Idempotencia: UUID gerado pelo cliente por submit (reusado no retry). Opcional (compat): quando
  // presente, reenviar a mesma chave devolve o pedido original em vez de criar outro (sem duplicar
  // estoque/faturamento). Ver migration 0079.
  chave_idempotencia: UuidSchema.optional(),
})
export type PedidoCriarManualEntrada = z.infer<typeof PedidoCriarManualEntrada>

// Registrar (ou corrigir) o sinal recebido de um pedido ja criado.
export const PedidoSinalEntrada = z.strictObject({ sinal_centavos: Centavos, sinal_forma: formaPagamento.optional() })
export type PedidoSinalEntrada = z.infer<typeof PedidoSinalEntrada>

const formaPagamentoNaEntrega = z.union([formaPagamento, z.literal('fiado')])

export const PedidoStatusEntrada = z.strictObject({
  /** `problema` e `cancelado` exigem o motivo. */
  para: statusPedido,
  motivo: texto(300).optional(),
  /** Sair para entrega fora da área e sem taxa: o dono confirma que sabe (mesma trava do despacho). */
  confirmar_fora_da_area: z.boolean().optional(),
  /** Voltar um pedido de Entregue: o dono confirma que sabe do efeito no caixa e no acerto do motoboy. */
  confirmar_voltar_entregue: z.boolean().optional(),
  /** Entregue: a forma de pagamento escolhida no toque, ou `fiado`. Obrigatória se o pedido ainda não tem forma, fiado nem pagamento. */
  forma_pagamento: formaPagamentoNaEntrega.optional(),
})
export type PedidoStatusEntrada = z.infer<typeof PedidoStatusEntrada>

// G13 (repetir pedido inteiro): cria um pedido NOVO a partir de um pedido ANTERIOR do mesmo
// cliente/loja, reusando os itens (item_id + opcoes do snapshot), reresolvidos contra o cardapio
// de AGORA (preco/disponibilidade atuais; preco nunca vem do corpo). Os campos abaixo sobrescrevem
// o que vier do pedido anterior (todos opcionais); o restante (cliente, modalidade) herda do anterior.
export const PedidoRepetirEntrada = z.strictObject({
  endereco_id: UuidSchema.optional(),
  taxa_entrega_centavos: Centavos.optional(),
  observacao: texto(500).nullable().optional(),
  forma_pagamento: formaPagamento.nullable().optional(),
  troco_para_centavos: Centavos.nullable().optional(),
  // Idempotencia do repetir (mesma regra do criar manual; ver migration 0079).
  chave_idempotencia: UuidSchema.optional(),
})
export type PedidoRepetirEntrada = z.infer<typeof PedidoRepetirEntrada>

// Transicao de status EM LOTE (coordenacao com o despacho: mover a corrida para `saiu_entrega`;
// tambem usavel pelo painel/atendente). Aplica a mesma maquina de estados do POST /:id/status,
// de forma atomica (tudo ou nada): transicao invalida em qualquer pedido rejeita o lote inteiro.
// Idempotente: pedido ja no status alvo e no-op (`mudou: false`), nao erro.
export const PedidoTransicaoLoteEntrada = z.strictObject({
  pedido_ids: z.array(UuidSchema).min(1).max(100),
  para: statusPedido,
  motivo: texto(300).optional(),
  confirmar_voltar_entregue: z.boolean().optional(),
  /** Entregue em lote: mesma regra do status de um pedido, vale para todos do lote. */
  forma_pagamento: formaPagamentoNaEntrega.optional(),
})
export type PedidoTransicaoLoteEntrada = z.infer<typeof PedidoTransicaoLoteEntrada>

export const PedidoTransicaoResultado = z.strictObject({
  pedido_id: UuidSchema,
  codigo: z.string(),
  de: statusPedido,
  para: statusPedido,
  mudou: z.boolean(),
})
export const PedidoTransicaoLoteSaida = z.strictObject({
  resultados: z.array(PedidoTransicaoResultado),
})
export type PedidoTransicaoLoteSaida = z.infer<typeof PedidoTransicaoLoteSaida>

export const colunaKanban = z.enum(['novo', 'em_preparo', 'pronto', 'saiu_entrega', 'entregue', 'problema', 'cancelado'])
export type ColunaKanban = z.infer<typeof colunaKanban>

export const KanbanQuery = z.strictObject({
  modalidade: modalidadePedido.optional(),
  origem: origemPedido.optional(),
  /** Dia de negocio (America/Sao_Paulo) de criacao, AAAA-MM-DD. */
  data: z.iso.date().optional(),
  coluna: colunaKanban.optional(),
  cursor: z.string().min(1).max(512).optional(),
  limite: z.coerce.number().int().min(1).max(100).default(50),
})
export type KanbanQuery = z.infer<typeof KanbanQuery>

// `escpos`: bytes ESC/POS da comanda (init + CP860 + corte) em base64, para um agente local de
// impressao enviar direto a termica (porta RAW 9100). `largura` respeita 32/48 colunas como o texto.
export const ImpressaoQuery = z.strictObject({
  formato: z.enum(['html', 'texto', 'escpos']).default('texto'),
  largura: z.coerce.number().int().refine((n) => n === 32 || n === 48, 'use 32 (58mm) ou 48 (80mm)').default(48),
})

const destinos = z.array(statusPedido)

// Resumo dos itens no card: o que a cozinha e o motoboy precisam ler sem abrir o pedido.
export const PedidoCardItem = z.strictObject({
  quantidade: z.number().int(),
  nome: z.string(),
  /** Opcoes escolhidas (ex.: "Recheio: Ninho"), na ordem em que foram gravadas. */
  opcoes: z.array(z.string()),
  observacao: z.string().nullable(),
})

export const PedidoCard = z.strictObject({
  id: UuidSchema,
  codigo: z.string(),
  status: statusPedido,
  origem: origemPedido,
  modalidade: modalidadePedido,
  total_centavos: Centavos,
  qtd_itens: z.number().int(),
  cliente_nome: z.string().nullable(),
  /** Cliente marcado como suspeito pela loja (tentativa de golpe). O motivo é só para a equipe. */
  cliente_suspeito: z.boolean(),
  cliente_suspeito_motivo: z.string().nullable(),
  problema_motivo: z.string().nullable(),
  problema_em: DataHoraIso.nullable().optional(),
  motoboy_nome: z.string().nullable(),
  /** Saiu por entregador de aplicativo (sem motoboy da loja). */
  entrega_por_aplicativo: z.boolean().optional(),
  /** Quando o pedido foi entregue ou retirado. Null enquanto não fechou. */
  entregue_em: DataHoraIso.nullable().optional(),
  corrida_id: UuidSchema.nullable(),
  ordem_parada: z.number().int().nullable(),
  zona_id: UuidSchema.nullable(),
  forma_pagamento: formaPagamento.nullable(),
  troco_para_centavos: Centavos.nullable(),
  /** Pedido marcado como fiado (o cliente paga depois). */
  fiado: z.boolean().optional(),
  observacao: z.string().nullable(),
  /** Endereco de entrega em uma linha (logradouro, numero, bairro). Null na retirada. */
  endereco_resumo: z.string().nullable(),
  /** Encomenda: quando o cliente quer receber/retirar. Null = pedido imediato. */
  agendado_para: DataHoraIso.nullable(),
  sinal_centavos: Centavos,
  /** Existe pagamento online (Pix) confirmado: o cartão mostra "Pix pago" ou "Pix a confirmar". */
  pago_online: z.boolean(),
  ...camposDinheiroDoPedido,
  itens: z.array(PedidoCardItem),
  /** Entrega sem zona e fora das zonas de bairro cadastradas: o dono decide antes de despachar. */
  fora_da_area: z.boolean(),
  criado_em: DataHoraIso,
  destinos,
})
export type PedidoCard = z.infer<typeof PedidoCard>

export const KanbanColuna = z.strictObject({
  itens: z.array(PedidoCard),
  proximoCursor: z.string().nullable(),
})
// Encomendas por data de entrega (visao da semana). `de` e `ate` sao dias de negocio (America/Sao_Paulo).
export const EncomendasQuery = z.strictObject({
  de: z.iso.date(),
  ate: z.iso.date(),
})
export type EncomendasQuery = z.infer<typeof EncomendasQuery>
export const PedidoEncomendasSaida = z.strictObject({ itens: z.array(PedidoCard) })
export type PedidoEncomendasSaida = z.infer<typeof PedidoEncomendasSaida>

export const PedidoKanbanSaida = z.strictObject({
  colunas: z.strictObject({
    novo: KanbanColuna.optional(),
    em_preparo: KanbanColuna.optional(),
    pronto: KanbanColuna.optional(),
    saiu_entrega: KanbanColuna.optional(),
    entregue: KanbanColuna.optional(),
    problema: KanbanColuna.optional(),
    cancelado: KanbanColuna.optional(),
  }),
})
export type PedidoKanbanSaida = z.infer<typeof PedidoKanbanSaida>

export const OpcaoPedidoSaida = z.strictObject({
  id: UuidSchema,
  opcao_id: UuidSchema.nullable(),
  grupo_nome_snapshot: z.string(),
  nome_snapshot: z.string(),
  preco_centavos: Centavos,
})
export const ItemPedidoSaida = z.strictObject({
  id: UuidSchema,
  item_id: UuidSchema.nullable(),
  nome_snapshot: z.string(),
  preco_unitario_centavos: Centavos,
  quantidade: z.number().int(),
  total_centavos: Centavos,
  observacao: z.string().nullable(),
  cancelado: z.boolean(),
  opcoes: z.array(OpcaoPedidoSaida),
})
export const EnderecoPedidoSaida = z.strictObject({
  id: UuidSchema,
  logradouro: z.string(),
  numero: z.string().nullable(),
  complemento: z.string().nullable(),
  bairro: z.string().nullable(),
  cidade: z.string().nullable(),
  uf: z.string().nullable(),
  cep: z.string().nullable(),
  referencia: z.string().nullable(),
})
export const ClientePedidoSaida = z.strictObject({
  id: UuidSchema,
  nome: z.string().nullable(),
  /** Número completo (E.164). Null para quem não tem `dados_sensiveis:revelar`. */
  telefone: z.string().nullable(),
  telefone_mascarado: z.string().nullable(),
})

export const PedidoDetalheSaida = z.strictObject({
  id: UuidSchema,
  codigo: z.string(),
  status: statusPedido,
  origem: origemPedido,
  modalidade: modalidadePedido,
  subtotal_centavos: Centavos,
  taxa_entrega_centavos: Centavos,
  total_centavos: Centavos,
  forma_pagamento: formaPagamento.nullable(),
  troco_para_centavos: Centavos.nullable(),
  /** Pedido marcado como fiado (o cliente paga depois). */
  fiado: z.boolean().optional(),
  observacao: z.string().nullable(),
  problema_motivo: z.string().nullable(),
  problema_em: DataHoraIso.nullable(),
  /** E-mail de quem marcou o problema ou cancelou. */
  problema_por: z.string().nullable(),
  entregue_em: DataHoraIso.nullable(),
  agendado_para: DataHoraIso.nullable(),
  sinal_centavos: Centavos,
  ...camposDinheiroDoPedido,
  criado_em: DataHoraIso,
  atualizado_em: DataHoraIso,
  conversa_id: UuidSchema.nullable(),
  zona_id: UuidSchema.nullable(),
  fora_da_area: z.boolean(),
  corrida_id: UuidSchema.nullable(),
  ordem_parada: z.number().int().nullable(),
  motoboy_id: UuidSchema.nullable(),
  motoboy_nome: z.string().nullable(),
  entrega_por_aplicativo: z.boolean().optional(),
  cliente_suspeito: z.boolean(),
  cliente_suspeito_motivo: z.string().nullable(),
  cliente: ClientePedidoSaida.nullable(),
  endereco: EnderecoPedidoSaida.nullable(),
  itens: z.array(ItemPedidoSaida),
  destinos,
})
export type PedidoDetalheSaida = z.infer<typeof PedidoDetalheSaida>

export const PedidoImpressaoSaida = z.strictObject({
  formato: z.enum(['html', 'texto', 'escpos']),
  // Em `escpos`, `conteudo` e o payload ESC/POS em base64 (bytes, nao texto imprimivel).
  conteudo: z.string(),
})
export type PedidoImpressaoSaida = z.infer<typeof PedidoImpressaoSaida>
