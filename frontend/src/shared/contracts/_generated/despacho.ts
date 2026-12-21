// GERADO POR scripts/gen_contracts a partir de backend/packages/shared/src/contracts/despacho.ts.
// NAO EDITAR A MAO: rode `npm run gen:contracts` no backend.

// Contratos de borda do modulo despacho (basico/manual): atribuir motoboy ao pedido e montar a
// corrida (1 motoboy, N pedidos, ordem de parada definida a mao). Fonte unica (o codegen reemite
// para o front). Schemas Zod estritos (SEC-081): `loja_id` nunca vem do corpo.
// Dinheiro em centavos. O valor do motoboy por parada vem da zona do pedido (zonas_entrega).
// A roteirizacao automatica (`sugerida = true`) e de outra onda: aqui `sugerida` e sempre false.
import { z } from 'zod'
import { formaPagamento } from './caixa'
import { origemPedido, statusCorrida, statusPedido, tipoVeiculo } from './enums'
import { camposDinheiroDoPedido, Centavos, UuidSchema } from './primitivos'

const Uuid = UuidSchema
const DataHora = z.string().min(1)

/** Teto defensivo de pedidos por corrida (SEC-081): lote de moto, nao carga. */
export const CORRIDA_PEDIDOS_MAX = 50

const ListaPedidos = z.array(Uuid).min(1).max(CORRIDA_PEDIDOS_MAX)

// statusCorrida vem de ./enums (fonte unica); reusado aqui sem redefinir.

// ---------------------------------------------------------------------------------------------
// Entradas
// ---------------------------------------------------------------------------------------------
export const AtribuirMotoboyEntrada = z.strictObject({ motoboy_id: Uuid })
export type AtribuirMotoboyEntrada = z.infer<typeof AtribuirMotoboyEntrada>

/** Corrida nasce em `montando`, opcionalmente ja com motoboy e lista de pedidos (ordem = parada). */
/**
 * Saida de entrega fora da area (sem zona e sem taxa): o servidor recusa ate o dono confirmar.
 * Vale para "Saiu para entrega" avulso e para despachar a corrida.
 */
export const SaidaEntrada = z.strictObject({
  confirmar_fora_da_area: z.boolean().optional(),
  /** Saída por entregador de aplicativo: dispensa o motoboy e não gera repasse. */
  por_aplicativo: z.boolean().optional(),
})
export type SaidaEntrada = z.infer<typeof SaidaEntrada>

/** Retirada: a forma escolhida no toque, ou `fiado`. Obrigatória se o pedido ainda não tem forma, fiado nem pagamento. */
export const RetiradaEntrada = z.strictObject({
  forma_pagamento: z.union([formaPagamento, z.literal('fiado')]).optional(),
})
export type RetiradaEntrada = z.infer<typeof RetiradaEntrada>

/**
 * Concluir a corrida: a forma de pagamento de cada pedido que ainda não tem forma, fiado nem pagamento,
 * por id de pedido. Pedido que já tem forma não precisa entrar aqui.
 */
export const ConcluirCorridaEntrada = z.strictObject({
  formas: z.record(Uuid, z.union([formaPagamento, z.literal('fiado')])).optional(),
})
export type ConcluirCorridaEntrada = z.infer<typeof ConcluirCorridaEntrada>

/** Modo do despacho da conta: uma fila por loja, ou uma esteira única com os pedidos de várias lojas. */
export const DespachoModo = z.enum(['por_loja', 'esteira_unica'])
export type DespachoModo = z.infer<typeof DespachoModo>

export const DespachoModoEntrada = z.strictObject({ modo: DespachoModo })
export type DespachoModoEntrada = z.infer<typeof DespachoModoEntrada>

/**
 * Pedido de entrega fora da área (sem zona): o dono define a taxa que o cliente paga e o valor que o
 * motoboy recebe. O total do pedido passa a ser subtotal mais a taxa. Só antes de o pedido sair.
 */
export const EntregaAjusteEntrada = z.strictObject({
  taxa_entrega_centavos: Centavos,
  valor_motoboy_centavos: Centavos,
})
export type EntregaAjusteEntrada = z.infer<typeof EntregaAjusteEntrada>

export const EntregaAjusteSaida = z.strictObject({
  pedido_id: Uuid,
  taxa_entrega_centavos: Centavos,
  valor_motoboy_centavos: Centavos,
  total_centavos: Centavos,
})
export type EntregaAjusteSaida = z.infer<typeof EntregaAjusteSaida>

export const CorridaEntrada = z.strictObject({
  motoboy_id: Uuid.optional(),
  pedido_ids: ListaPedidos.optional(),
})
export type CorridaEntrada = z.infer<typeof CorridaEntrada>

export const AdicionarPedidosEntrada = z.strictObject({ pedido_ids: ListaPedidos })
export type AdicionarPedidosEntrada = z.infer<typeof AdicionarPedidosEntrada>

/** Lista COMPLETA dos pedidos da corrida na nova ordem de parada. */
export const ReordenarParadasEntrada = z.strictObject({ pedido_ids: ListaPedidos })
export type ReordenarParadasEntrada = z.infer<typeof ReordenarParadasEntrada>

// ---------------------------------------------------------------------------------------------
// Saidas
// ---------------------------------------------------------------------------------------------
/**
 * Por que o aviso de WhatsApp da corrida não saiu para o motoboy: a loja não tem número conectado, ou o
 * motoboy não tem telefone. O despacho segue valendo; o dono manda o link do motoboy à mão.
 */
export const AvisoMotoboySemEnvio = z.enum(['sem_numero', 'sem_telefone'])
export type AvisoMotoboySemEnvio = z.infer<typeof AvisoMotoboySemEnvio>

export const PedidoDespachoSaida = z.strictObject({
  pedido_id: Uuid,
  motoboy_id: Uuid.nullable(),
  motoboy_nome: z.string().nullable(),
  corrida_id: Uuid.nullable(),
  /** Só na saída do pedido: presente quando o aviso ao motoboy não foi enfileirado. */
  aviso_motoboy_sem_envio: AvisoMotoboySemEnvio.optional(),
})
export type PedidoDespachoSaida = z.infer<typeof PedidoDespachoSaida>

/** Endereco resumido da parada; `lat/lng` podem ser nulos (sem geocodificacao nesta onda). */
export const EnderecoParada = z.strictObject({
  resumo: z.string().nullable(),
  bairro: z.string().nullable(),
  lat: z.number().nullable(),
  lng: z.number().nullable(),
})

export const ParadaSaida = z.strictObject({
  pedido_id: Uuid,
  /** Loja do pedido: na esteira única o cartão diz de qual loja é. */
  loja_id: Uuid,
  loja_nome: z.string(),
  codigo: z.string(),
  status: statusPedido,
  ordem_parada: z.number().int().nullable(),
  total_centavos: Centavos,
  zona_id: Uuid.nullable(),
  zona_nome: z.string().nullable(),
  valor_motoboy_centavos: Centavos,
  /** Entrega sem zona e fora das zonas de bairro cadastradas (o dono decide antes de sair). */
  fora_da_area: z.boolean(),
  /** Taxa de entrega cobrada no pedido (zero em pedido fora da area sem taxa definida). */
  taxa_entrega_centavos: Centavos,
  /** Como o cliente paga e, em dinheiro, o valor da nota (o troco a levar sai de nota menos total). */
  forma_pagamento: formaPagamento.nullable(),
  troco_para_centavos: Centavos.nullable(),
  /** Fiado: o cliente paga depois, o motoboy nao cobra na porta. */
  fiado: z.boolean(),
  /** Existe pagamento online (Pix) confirmado: o cartão mostra "Pix pago" ou "Pix a confirmar". */
  pago_online: z.boolean().optional(),
  ...camposDinheiroDoPedido,
  /** Canal de origem do pedido e nome do cliente (sem telefone), para o cartao dizer de quem e. */
  origem: origemPedido,
  cliente_nome: z.string().nullable(),
  endereco: EnderecoParada,
})
export type ParadaSaida = z.infer<typeof ParadaSaida>

export const CorridaSaida = z.strictObject({
  id: Uuid,
  status: statusCorrida,
  /** Corrida desfeita em `montando`: encerrada sem nunca ter sido despachada. */
  cancelada: z.boolean(),
  sugerida: z.boolean(),
  motoboy_id: Uuid.nullable(),
  motoboy_nome: z.string().nullable(),
  despachada_em: DataHora.nullable(),
  concluida_em: DataHora.nullable(),
  criado_em: DataHora,
  valor_motoboy_total_centavos: Centavos,
  /** Dinheiro que o motoboy recebe nas paradas e devolve à loja (soma das paradas; o troco fica de fora). */
  dinheiro_com_motoboy_centavos: Centavos,
  paradas: z.array(ParadaSaida),
  /** Só ao despachar: presente quando o aviso ao motoboy não foi enfileirado. */
  aviso_motoboy_sem_envio: AvisoMotoboySemEnvio.optional(),
})
export type CorridaSaida = z.infer<typeof CorridaSaida>

export const PedidoProntoSaida = z.strictObject({
  pedido_id: Uuid,
  /** Loja do pedido: na esteira única o cartão diz de qual loja é. */
  loja_id: Uuid,
  loja_nome: z.string(),
  codigo: z.string(),
  status: statusPedido,
  total_centavos: Centavos,
  zona_id: Uuid.nullable(),
  zona_nome: z.string().nullable(),
  valor_motoboy_centavos: Centavos,
  fora_da_area: z.boolean(),
  /**
   * Só em pedido fora da área: taxa da zona mais próxima e o maior valor de motoboy da loja. A tela os
   * preenche no diálogo "Sair mesmo assim", e o dono pode mudar na hora.
   */
  sugestao_fora_da_area: z
    .strictObject({ zona_nome: z.string().nullable(), taxa_centavos: Centavos, valor_motoboy_centavos: Centavos })
    .nullable(),
  /** Taxa de entrega cobrada no pedido (zero em pedido fora da area sem taxa definida). */
  taxa_entrega_centavos: Centavos,
  /** Como o cliente paga e, em dinheiro, o valor da nota (o troco a levar sai de nota menos total). */
  forma_pagamento: formaPagamento.nullable(),
  troco_para_centavos: Centavos.nullable(),
  /** Fiado: o cliente paga depois, o motoboy nao cobra na porta. */
  fiado: z.boolean(),
  /** Existe pagamento online (Pix) confirmado: o cartão mostra "Pix pago" ou "Pix a confirmar". */
  pago_online: z.boolean(),
  ...camposDinheiroDoPedido,
  /** Canal de origem do pedido e nome do cliente (sem telefone), para o cartao dizer de quem e. */
  origem: origemPedido,
  cliente_nome: z.string().nullable(),
  /** Motoboy ja escolhido para este pedido (entrega avulsa); nulo enquanto nao atribuido. */
  motoboy_id: Uuid.nullable(),
  motoboy_nome: z.string().nullable(),
  /** Saiu por entregador de aplicativo (sem motoboy da loja). */
  por_aplicativo: z.boolean(),
  /** Encomenda: quando o cliente vai buscar (nulo em pedido comum) e quanto já pagou de sinal. */
  agendado_para: DataHora.nullable(),
  sinal_centavos: Centavos,
  endereco: EnderecoParada,
  criado_em: DataHora,
})
export type PedidoProntoSaida = z.infer<typeof PedidoProntoSaida>

export const MotoboyCargaSaida = z.strictObject({
  id: Uuid,
  nome: z.string(),
  veiculo: tipoVeiculo,
  corridas_abertas: z.number().int(),
  pedidos_em_aberto: z.number().int(),
  /** O mesmo motoboy (cadastro da conta) em OUTRAS lojas: corridas e pedidos em aberto lá. */
  corridas_abertas_outras_lojas: z.number().int().default(0),
  pedidos_em_aberto_outras_lojas: z.number().int().default(0),
  /** Nomes das outras lojas onde ele esta ocupado (so as que o usuario enxerga). */
  ocupado_em_lojas: z.array(z.string()).default([]),
  /** Lojas (do escopo do usuário) em que este motoboy atende, incluindo a loja ativa. */
  lojas_atendidas: z.array(z.string()).default([]),
  /** Ids das mesmas lojas: o painel filtra, por pedido, os motoboys que atendem a loja DO PEDIDO. */
  lojas_atendidas_ids: z.array(Uuid).default([]),
})
export type MotoboyCargaSaida = z.infer<typeof MotoboyCargaSaida>

export const DespachoPainelSaida = z.strictObject({
  /** Modo da conta e as lojas que o painel cobre (mais de uma só na esteira única). */
  modo: DespachoModo.default('por_loja'),
  lojas: z.array(z.strictObject({ id: Uuid, nome: z.string() })).default([]),
  pedidos_prontos: z.array(PedidoProntoSaida),
  /** Retiradas prontas: o dono marca "Cliente retirou" quando o cliente busca. */
  retiradas_prontas: z.array(PedidoProntoSaida),
  /** Pedidos que já saíram sem corrida (saída avulsa), com motoboy ou por aplicativo. O dono vê quem está na rua. */
  pedidos_na_rua: z.array(PedidoProntoSaida),
  corridas: z.array(CorridaSaida),
  motoboys: z.array(MotoboyCargaSaida),
})
export type DespachoPainelSaida = z.infer<typeof DespachoPainelSaida>

export const DespachoModoSaida = z.strictObject({ modo: DespachoModo })
export type DespachoModoSaida = z.infer<typeof DespachoModoSaida>

/** Listagem leve de motoboys para o seletor do despacho: so id, nome, veiculo e ativo (sem PII). */
export const MotoboySeletorSaida = z.strictObject({
  id: Uuid,
  nome: z.string(),
  veiculo: tipoVeiculo,
  ativo: z.boolean(),
})
export type MotoboySeletorSaida = z.infer<typeof MotoboySeletorSaida>

export const MotoboySeletorListaSaida = z.strictObject({ itens: z.array(MotoboySeletorSaida) })
export type MotoboySeletorListaSaida = z.infer<typeof MotoboySeletorListaSaida>
