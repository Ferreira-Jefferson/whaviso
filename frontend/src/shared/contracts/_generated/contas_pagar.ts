// GERADO POR scripts/gen_contracts a partir de backend/packages/shared/src/contracts/contas_pagar.ts.
// NAO EDITAR A MAO: rode `npm run gen:contracts` no backend.

// Contratos de borda do modulo contas a pagar: LANCAMENTOS MANUAIS (o que a loja paga a fornecedor
// ou a pessoa nao-motoboy). Fonte unica; o codegen reemite para o front. Schemas estritos (SEC-081).
// A loja efetiva vem do ESCOPO (x-loja-id), nunca do corpo/query (SEC-002). Dinheiro em centavos;
// dias (`YYYY-MM-DD`) em America/Sao_Paulo; instantes em ISO UTC.
//
// O acerto do motoboy NAO passa por aqui (e derivado das entregas, no proprio modulo). Este contrato
// e so para o pagavel DIGITADO na mao.
import { z } from 'zod'
import { camposDinheiroDoPedido, UuidSchema } from './primitivos'
import {
  credorTipo, periodicidadeFixo, regimePagamento, statusContaPagar, tipoLancamento,
} from './enums'

/** Dia de negocio America/Sao_Paulo, `YYYY-MM-DD`. */
const Dia = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/)
const ValorPagavel = z.number().int().min(1).max(1_000_000_000)
const ChaveIdempotencia = z.string().regex(/^[A-Za-z0-9_.:-]{1,120}$/)

/**
 * O credor é opcional (aluguel, luz, conta avulsa). Com credor: credor_id = fornecedor_id ou pessoa_id,
 * conforme credor_tipo (a api casa com a FK certa). Sem credor: `para_quem` é um texto livre, opcional.
 */
export const ContaPagarEntrada = z.strictObject({
  credor_tipo: credorTipo.optional(),
  credor_id: UuidSchema.optional(),
  para_quem: z.string().trim().min(1).max(120).optional(),
  descricao: z.string().min(1).max(200),
  valor_centavos: ValorPagavel,
  vencimento: Dia.optional(),
  competencia: Dia.optional(),
  chave_idempotencia: ChaveIdempotencia.optional(),
  /** 'mensal': repete todo mês no dia do vencimento. 'quinzenal': repete a cada 15 dias. Exige `vencimento`. Sem o campo, lança uma conta só. */
  repetir: z.enum(['mensal', 'quinzenal']).optional(),
}).superRefine((e, ctx) => {
  if (Boolean(e.credor_tipo) !== Boolean(e.credor_id)) {
    ctx.addIssue({ code: 'custom', path: ['credor_id'], message: 'informe o tipo e o credor juntos, ou nenhum dos dois' })
  }
  if (e.para_quem && e.credor_id) {
    ctx.addIssue({ code: 'custom', path: ['para_quem'], message: '"Para quem" só vale sem credor cadastrado' })
  }
})
export type ContaPagarNovo = z.input<typeof ContaPagarEntrada>

export const ContaPagarAtualizarEntrada = z
  .strictObject({
    descricao: z.string().min(1).max(200).optional(),
    valor_centavos: ValorPagavel.optional(),
    vencimento: Dia.nullable().optional(),
    competencia: Dia.nullable().optional(),
  })
  .refine((o) => Object.keys(o).length > 0, { message: 'informe ao menos um campo' })
export type ContaPagarPatch = z.input<typeof ContaPagarAtualizarEntrada>

export const ContaPagarListaQuery = z.strictObject({
  credor_tipo: credorTipo.optional(),
  status: statusContaPagar.optional(),
  de: Dia.optional(),
  ate: Dia.optional(),
})

export const ContaPagarSaida = z.strictObject({
  id: UuidSchema,
  credor_tipo: credorTipo.nullable(),
  credor_id: UuidSchema.nullable(),
  /** Nome do credor, o texto de "Para quem" ou "Sem credor". */
  credor_nome: z.string(),
  descricao: z.string(),
  valor_centavos: z.number().int(),
  vencimento: Dia.nullable(),
  competencia: Dia.nullable(),
  status: statusContaPagar,
  /** Conta a pagar cujo vencimento já passou (dia de negócio em America/Sao_Paulo). */
  vencida: z.boolean(),
  pago_em: z.string().nullable(),
  criado_em: z.string().min(1),
  /** true enquanto a conta fixa ainda repete todo mês (a repetição não foi parada). */
  repete_mensal: z.boolean(),
  /** Como a conta fixa repete enquanto a repetição não foi parada: todo mês, a cada 15 dias, ou nula. */
  repete: z.enum(['mensal', 'quinzenal']).nullable(),
  /** Conta fixa: vencimento da próxima conta, enquanto ela ainda não entrou na lista (patricia-r6-p3-03). */
  proxima_vencimento: Dia.nullable(),
  /** Dia em que a próxima conta entra na lista (30 dias antes no mensal, 15 dias antes no quinzenal). */
  proxima_aparece_em: Dia.nullable(),
})
export type ContaPagarDto = z.infer<typeof ContaPagarSaida>

export const ContaPagarListaSaida = z.strictObject({ itens: z.array(ContaPagarSaida) })

/**
 * POST /contas-pagar/:id/pagar: envia o total visto; a api recusa (409) se divergiu.
 * `saiu_do_caixa`: o dinheiro saiu do caixa aberto. A api grava a sangria no mesmo ato (409 `caixa_fechado` se não há caixa aberto).
 */
export const PagarContaEntrada = z.strictObject({
  valor_centavos: z.number().int(),
  saiu_do_caixa: z.boolean().optional(),
})

// ---------------------------------------------------------------------------------------------
// Acerto do motoboy POR PERIODO (aplicando o regime de pagamento). O acerto cobre [de, ate]
// inclusivo; o total e DERIVADO do regime + ledger motoboy_lancamentos e so e congelado no
// pagamento. Dinheiro em centavos; o ajuste pode ser negativo.
// ---------------------------------------------------------------------------------------------
export const AcertoPeriodoQuery = z.strictObject({ de: Dia, ate: Dia })

/** Um lancamento do ledger (entrega automatica ou ajuste manual) dentro do periodo. */
export const AcertoLancamento = z.strictObject({
  id: z.string(),
  data: Dia,
  tipo: tipoLancamento,
  pedido_id: UuidSchema.nullable(),
  valor_centavos: z.number().int(),
  descricao: z.string().nullable(),
  criado_em: z.string().min(1),
})

/** Pedido cancelado que estava na corrida do motoboy: fica fora do total, só para a dona saber e decidir um ajuste. */
export const AcertoCancelado = z.strictObject({
  pedido_id: UuidSchema,
  codigo: z.string(),
  total_centavos: z.number().int(),
  motivo: z.string().nullable(),
})

/** O acerto de UM motoboy no periodo, com o breakdown por regime. */
export const AcertoMotoboyLinha = z.strictObject({
  motoboy_id: UuidSchema,
  motoboy_nome: z.string(),
  regime_pagamento: regimePagamento,
  periodicidade_fixo: periodicidadeFixo,
  valor_fixo_centavos: z.number().int(),
  qtd_entregas: z.number().int(),
  dias_trabalhados: z.number().int(),
  entregas_centavos: z.number().int(),
  /** Parcela fixa derivada no periodo (regime fixo/fixo_mais_entrega; 0 em por_entrega). */
  fixo_centavos: z.number().int(),
  ajustes_centavos: z.number().int(),
  /** Derivado: (regime inclui fixo? fixo:0) + (regime inclui entrega? entregas:0) + ajustes. */
  total_centavos: z.number().int(),
  /** true so quando [de,ate] tem acerto PAGO e nada ficou em aberto. Parte paga: ver `pago_centavos`. */
  pago: z.boolean(),
  /** Parte do total que ja esta em acerto pago. */
  pago_centavos: z.number().int(),
  /** O que ainda falta pagar no periodo (fora de acerto pago). */
  a_pagar_centavos: z.number().int(),
  /** Ultimo dia de acerto pago que toca o periodo (o que falta comeca no dia seguinte); null se nenhum. */
  pago_ate: Dia.nullable(),
  lancamentos: z.array(AcertoLancamento),
  /** Pedidos cancelados do motoboy no período. Não entram em nenhum total. */
  cancelados: z.array(AcertoCancelado),
})

export const AcertoPeriodoSaida = z.strictObject({
  de: Dia,
  ate: Dia,
  total_centavos: z.number().int(),
  linhas: z.array(AcertoMotoboyLinha),
})

// Acerto do motoboy da CONTA: soma as lojas em que a mesma pessoa roda (so as lojas que o usuario
// enxerga). Somente leitura: o pagamento e o ajuste seguem por loja (cada loja paga a sua parte).
export const AcertoContaLoja = z.strictObject({
  loja_id: UuidSchema,
  loja_nome: z.string(),
  motoboy_id: UuidSchema,
  regime_pagamento: regimePagamento,
  qtd_entregas: z.number().int(),
  entregas_centavos: z.number().int(),
  fixo_centavos: z.number().int(),
  ajustes_centavos: z.number().int(),
  total_centavos: z.number().int(),
  /** O que ainda se deve (fora de acerto pago). */
  a_pagar_centavos: z.number().int(),
  pago: z.boolean(),
})

/** Uma entrega ou ajuste do periodo, com a loja de origem. */
export const AcertoContaLancamento = AcertoLancamento.extend({
  loja_id: UuidSchema,
  loja_nome: z.string(),
})

export const AcertoContaMotoboy = z.strictObject({
  motoboy_conta_id: UuidSchema,
  motoboy_nome: z.string(),
  qtd_entregas: z.number().int(),
  /** Entregas do periodo que ainda nao estao em acerto pago (as que o valor a pagar cobre). */
  qtd_entregas_a_pagar: z.number().int(),
  /** Entregas feitas que valem R$ 0,00 ao motoboy (fora da área ou zona sem taxa). Já contam em qtd_entregas. */
  entregas_sem_taxa: z.number().int(),
  /** Pedidos do motoboy marcados com problema no período: ficam fora da conta (nao sao entrega concluida). */
  pedidos_com_problema: z.number().int(),
  total_centavos: z.number().int(),
  a_pagar_centavos: z.number().int(),
  lojas: z.array(AcertoContaLoja),
  lancamentos: z.array(AcertoContaLancamento),
})

export const AcertoContaSaida = z.strictObject({
  de: Dia,
  ate: Dia,
  total_centavos: z.number().int(),
  a_pagar_centavos: z.number().int(),
  /** Lançamentos em aberto depois de `ate` (ex.: entrega de um dia já pago vai para o dia seguinte ao acerto). */
  depois_centavos: z.number().int(),
  /** Primeiro dia desses lançamentos; null se não há nenhum. */
  depois_a_partir_de: Dia.nullable(),
  motoboys: z.array(AcertoContaMotoboy),
})
export type AcertoContaDto = z.infer<typeof AcertoContaSaida>

/** Ajuste manual no acerto (valor com sinal). data default hoje (SP); dia em acerto pago = 409. */
export const AcertoAjusteEntrada = z.strictObject({
  motoboy_id: UuidSchema,
  valor_centavos: z
    .number()
    .int()
    .min(-1_000_000_000)
    .max(1_000_000_000)
    .refine((v) => v !== 0, { message: 'valor não pode ser zero' }),
  descricao: z.string().min(1).max(200),
  data: Dia.optional(),
  chave_idempotencia: ChaveIdempotencia.optional(),
})

/**
 * Paga o saldo em aberto de um motoboy (todo lancamento sem acerto). total_centavos = o saldo visto; 409 se
 * divergir. `de` e `ate` sao so o periodo que a tela consultava: nao mudam o que se paga.
 */
export const PagarAcertoEntrada = z.strictObject({
  motoboy_id: UuidSchema,
  de: Dia.optional(),
  ate: Dia.optional(),
  total_centavos: z.number().int(),
})

export const AcertoPagoSaida = z.strictObject({
  id: UuidSchema,
  motoboy_id: UuidSchema,
  periodo_inicio: Dia,
  periodo_fim: Dia,
  total_pago_centavos: z.number().int(),
  pago_em: z.string().min(1),
})
export type AcertoPagoDto = z.infer<typeof AcertoPagoSaida>
export type AcertoMotoboyLinhaDto = z.infer<typeof AcertoMotoboyLinha>
export type AcertoPeriodoDto = z.infer<typeof AcertoPeriodoSaida>

// ---------------------------------------------------------------------------------------------
// Link só de leitura do motoboy (ele não tem login). O dono gera na ficha do motoboy; o motoboy abre
// pelo celular e vê as entregas da semana e o acerto. O token claro só sai na criação (o banco guarda
// o hash sha256). A página pública nunca traz telefone nem endereço completo do cliente: só bairro e hora.
// ---------------------------------------------------------------------------------------------
export const MotoboyLinkCriarEntrada = z.strictObject({
  motoboy_id: UuidSchema,
  /** Prazo do link em dias corridos (de 1 a 30). */
  validade_dias: z.number().int().min(1).max(30).default(7),
})
export const MotoboyLinkListaQuery = z.strictObject({ motoboy_id: UuidSchema })

export const MotoboyLinkEstado = z.enum(['ativo', 'expirado', 'revogado'])
export const MotoboyLinkItem = z.strictObject({
  id: UuidSchema,
  estado: MotoboyLinkEstado,
  criado_em: z.string().min(1),
  expira_em: z.string().min(1),
  revogado_em: z.string().nullable(),
  ultimo_acesso_em: z.string().nullable(),
})
export const MotoboyLinkListaSaida = z.strictObject({ itens: z.array(MotoboyLinkItem) })
/** Resposta da criação: o `token` aparece só aqui. O front monta a URL com ele. */
export const MotoboyLinkCriadoSaida = MotoboyLinkItem.extend({ token: z.string().min(20) })

export const MotoboyLinkTokenParams = z.strictObject({ token: z.string().min(20).max(80) })

export const MotoboyLinkEntrega = z.strictObject({
  codigo: z.string(),
  data: Dia,
  hora: z.string().regex(/^\d{2}:\d{2}$/),
  bairro: z.string().nullable(),
  valor_centavos: z.number().int(),
  /** false quando a entrega foi estornada (o pedido saiu de Entregue). */
  conta: z.boolean(),
})
/**
 * Corrida em andamento: pedido que saiu para entrega com este motoboy e ainda não foi entregue. Traz o
 * endereço, a referência e o troco para ele rodar. Some da resposta quando o pedido é entregue; o
 * telefone do cliente nunca vai aqui.
 */
export const MotoboyLinkCorridaAtiva = z.strictObject({
  codigo: z.string(),
  bairro: z.string().nullable(),
  /** Rua, número e complemento. */
  endereco: z.string().nullable(),
  referencia: z.string().nullable(),
  forma_pagamento: z.enum(['dinheiro', 'credito', 'debito', 'pix', 'outro']).nullable(),
  total_centavos: z.number().int(),
  /** Valor em dinheiro que o cliente vai entregar; só com pagamento em dinheiro. */
  troco_para_centavos: z.number().int().nullable(),
  ...camposDinheiroDoPedido,
  /** Valor da zona para o motoboy; null quando o pedido não tem zona. */
  valor_centavos: z.number().int().nullable(),
  /** Pedido marcado com problema que ainda está com o motoboy: continua na corrida, com a marca. */
  problema: z.boolean(),
  /** Pedido marcado como fiado: não se cobra na porta e não entra no dinheiro a devolver. */
  fiado: z.boolean(),
})
export const MotoboyLinkPublicoSaida = z.strictObject({
  motoboy_nome: z.string(),
  loja_nome: z.string(),
  de: Dia,
  ate: Dia,
  expira_em: z.string().min(1),
  em_andamento: z.array(MotoboyLinkCorridaAtiva),
  entregas: z.array(MotoboyLinkEntrega),
  acerto: z.strictObject({
    regime_pagamento: regimePagamento,
    qtd_entregas: z.number().int(),
    entregas_centavos: z.number().int(),
    fixo_centavos: z.number().int(),
    ajustes_centavos: z.number().int(),
    total_centavos: z.number().int(),
    /** Zero quando a semana já foi paga. */
    a_pagar_centavos: z.number().int(),
    pago: z.boolean(),
    pagamentos: z.array(z.strictObject({
      periodo_inicio: Dia,
      periodo_fim: Dia,
      total_pago_centavos: z.number().int(),
      pago_em: z.string().min(1),
    })),
  }),
})
export type MotoboyLinkPublicoDto = z.infer<typeof MotoboyLinkPublicoSaida>
export type MotoboyLinkCriadoDto = z.infer<typeof MotoboyLinkCriadoSaida>
export type MotoboyLinkItemDto = z.infer<typeof MotoboyLinkItem>
