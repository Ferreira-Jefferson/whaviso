// GERADO POR scripts/gen_contracts a partir de backend/packages/shared/src/contracts/caixa.ts.
// NAO EDITAR A MAO: rode `npm run gen:contracts` no backend.

// Contratos de borda do modulo caixa (PDV). Fonte unica; o codegen reemite para o front.
// Dinheiro sempre em centavos (inteiro). Valor de 'ajuste' pode ser negativo (correcao); os
// demais tipos sao sempre positivos. 'diferenca' (informado - calculado) tambem pode ser negativa.
import { z } from 'zod'
import { Centavos, DataHoraIso, UuidSchema } from './primitivos'

const TETO = 1_000_000_000

/** Valor assinado (para ajuste/diferenca); nunca zero numa entrada de movimento. */
export const ValorAssinado = z.number().int().gte(-TETO).lte(TETO)

export const tipoMovimentoCaixa = z.enum(['venda', 'sangria', 'suprimento', 'ajuste'])
export type TipoMovimentoCaixa = z.infer<typeof tipoMovimentoCaixa>

export const formaPagamento = z.enum(['dinheiro', 'credito', 'debito', 'pix', 'outro'])
export type FormaPagamento = z.infer<typeof formaPagamento>

export const statusCaixa = z.enum(['aberto', 'fechado'])
export type StatusCaixa = z.infer<typeof statusCaixa>

// ---- Entradas -------------------------------------------------------------------------------

export const CaixaAbrirEntrada = z.strictObject({
  saldo_inicial_centavos: Centavos.default(0),
})
export type CaixaAbrirEntrada = z.infer<typeof CaixaAbrirEntrada>

export const MovimentoEntrada = z.strictObject({
  tipo: tipoMovimentoCaixa,
  forma_pagamento: formaPagamento.optional(),
  valor_centavos: ValorAssinado,
  pedido_id: UuidSchema.optional(),
  motivo: z.string().trim().min(1).max(300).optional(),
  // Idempotencia: uma chave por acao do operador (ex.: uuid do clique). Reenviar o mesmo movimento
  // com a mesma chave e no-op (devolve o movimento ja gravado), fechando o duplo-clique/retry.
  chave_idempotencia: z.string().trim().regex(/^[A-Za-z0-9_.:-]{1,120}$/).optional(),
})
export type MovimentoEntrada = z.infer<typeof MovimentoEntrada>

export const CaixaFecharEntrada = z.strictObject({
  saldo_informado_centavos: Centavos,
  observacoes: z.string().trim().min(1).max(500).optional(),
})
export type CaixaFecharEntrada = z.infer<typeof CaixaFecharEntrada>

// ---- Saidas ---------------------------------------------------------------------------------

export const CaixaSaida = z.strictObject({
  id: UuidSchema,
  status: statusCaixa,
  aberto_por_user_id: UuidSchema,
  aberto_em: DataHoraIso,
  saldo_inicial_centavos: Centavos,
  fechado_por_user_id: UuidSchema.nullable(),
  fechado_em: DataHoraIso.nullable(),
  saldo_informado_centavos: Centavos.nullable(),
  saldo_calculado_centavos: Centavos.nullable(),
  diferenca_centavos: z.number().int().nullable(),
  observacoes: z.string().nullable(),
})
export type CaixaSaida = z.infer<typeof CaixaSaida>

export const SessaoAbertaSaida = z.strictObject({
  caixa: CaixaSaida.nullable(),
})
export type SessaoAbertaSaida = z.infer<typeof SessaoAbertaSaida>

export const MovimentoSaida = z.strictObject({
  id: UuidSchema,
  caixa_id: UuidSchema,
  tipo: tipoMovimentoCaixa,
  forma_pagamento: formaPagamento.nullable(),
  valor_centavos: z.number().int(),
  pedido_id: UuidSchema.nullable(),
  motivo: z.string().nullable(),
  criado_por_user_id: UuidSchema,
  criado_em: DataHoraIso,
})
export type MovimentoSaida = z.infer<typeof MovimentoSaida>

/** Totais por forma de pagamento (so vendas); chaves ausentes = zero. */
export const TotaisPorForma = z.strictObject({
  dinheiro: Centavos,
  credito: Centavos,
  debito: Centavos,
  pix: Centavos,
  outro: Centavos,
})

/** De onde veio o dinheiro do turno: balcão (venda manual), salão (comanda) e delivery (pedido pago). */
export const TotaisPorOrigem = z.strictObject({
  balcao: Centavos,
  salao: Centavos,
  delivery: Centavos,
  fiado_recebido: Centavos,
})

/** Um pedido que alguém ainda deve (fiado sem baixa). `cliente_nome` pode faltar (pedido de balcão). */
export const FiadoItem = z.strictObject({
  pedido_id: UuidSchema,
  codigo: z.string(),
  cliente_id: UuidSchema.nullable(),
  cliente_nome: z.string().nullable(),
  total_centavos: Centavos,
  fiado_em: DataHoraIso,
})
export type FiadoItem = z.infer<typeof FiadoItem>

export const FiadoListaSaida = z.strictObject({
  itens: z.array(FiadoItem),
  total_centavos: Centavos,
})
export type FiadoListaSaida = z.infer<typeof FiadoListaSaida>

export const FiadoBaixaEntrada = z.strictObject({ forma_pagamento: formaPagamento })
export type FiadoBaixaEntrada = z.infer<typeof FiadoBaixaEntrada>

/** Pedido recente que ainda pode virar fiado (não pago no caixa, não fiado). */
export const FiadoCandidato = z.strictObject({
  pedido_id: UuidSchema,
  codigo: z.string(),
  cliente_nome: z.string().nullable(),
  total_centavos: Centavos,
  criado_em: DataHoraIso,
})
export const FiadoCandidatosSaida = z.strictObject({ itens: z.array(FiadoCandidato) })
export type FiadoCandidatosSaida = z.infer<typeof FiadoCandidatosSaida>

export const FiadoMarcadoSaida = z.strictObject({
  pedido_id: UuidSchema,
  fiado_em: DataHoraIso,
  fiado_baixa_em: DataHoraIso.nullable(),
})
export type FiadoMarcadoSaida = z.infer<typeof FiadoMarcadoSaida>

export const CaixaRelatorioSaida = z.strictObject({
  caixa: CaixaSaida,
  /** Vendas lançadas no caixa (balcão e salão), por forma. */
  totais_por_forma: TotaisPorForma,
  /** Pedidos de delivery/retirada pagos no turno e ainda não lançados no caixa, por forma. */
  pedidos_por_forma: TotaisPorForma,
  qtd_pedidos: z.number().int(),
  /** Fiado recebido (baixa) no turno, por forma. */
  fiado_recebido_por_forma: TotaisPorForma,
  /** Tudo que entrou no turno por forma: caixa + pedidos + fiado recebido. */
  total_por_forma: TotaisPorForma,
  total_recebido_centavos: Centavos,
  por_origem: TotaisPorOrigem,
  /**
   * O que entrou com o caixa fechado (desde o último fechamento). `incluido` verdadeiro (todo caixa novo): já entra
   * nos totais (e em `qtd_pedidos`) e `qtd`/`total_centavos` dão o valor da linha marcada. `incluido` falso: só caixa
   * aberto antes do tema 17; fica fora da conta até o dono incluir.
   */
  antes_da_abertura: z.strictObject({
    qtd: z.number().int(), total_centavos: Centavos, incluido: z.boolean(),
    /** Parte de `qtd`/`total_centavos` que é de pedido já entregue. O resto é sinal ou Pix de pedido ainda não entregue. */
    qtd_entregues: z.number().int(), total_entregues_centavos: Centavos,
  }),
  /**
   * Pedidos marcados com problema no turno. Ficam FORA de `total_recebido_centavos` e de `qtd_pedidos`.
   * `pago_online_centavos`: parte que já tinha Pix/cartão online confirmado (o dinheiro entrou; pode precisar de devolução).
   * `sinal_pago_centavos`: sinal de encomenda já recebido (fora do online) nesses pedidos; também precisa de devolução.
   */
  pedidos_com_problema: z.strictObject({
    qtd: z.number().int(), total_centavos: Centavos, pago_online_centavos: Centavos, sinal_pago_centavos: Centavos,
  }),
  /** Pedidos cancelados no turno (status cancelado). Mesma regra e mesmos campos de `pedidos_com_problema`. */
  pedidos_cancelados: z.strictObject({
    qtd: z.number().int(), total_centavos: Centavos, pago_online_centavos: Centavos, sinal_pago_centavos: Centavos,
  }),
  /** A devolver: Pix e sinal já recebidos dos pedidos cancelados no turno. `qtd` conta só os pedidos com dinheiro a devolver. */
  a_devolver: z.strictObject({ qtd: z.number().int(), total_centavos: Centavos }),
  /** Pedidos entregues sem forma de pagamento e sem pagamento online: fora de `total_recebido_centavos` até alguém informar a forma. */
  sem_forma_informada: z.strictObject({ qtd: z.number().int(), total_centavos: Centavos }),
  /**
   * Dinheiro com motoboys: `dinheiro_entregue_centavos` é o dinheiro de `entregas_qtd` entregas feitas por motoboy no
   * turno (já conta no esperado da gaveta, mas só chega quando o motoboy devolve). `na_rua_*`: corridas despachadas
   * agora e o dinheiro dos pedidos em dinheiro que estão nelas.
   */
  com_motoboys: z.strictObject({
    entregas_qtd: z.number().int(), dinheiro_entregue_centavos: Centavos,
    na_rua_corridas_qtd: z.number().int(), na_rua_dinheiro_centavos: Centavos,
  }),
  /** Pedidos ainda abertos (sem os fiados) que passam para o próximo turno. */
  pedidos_abertos: z.strictObject({ qtd: z.number().int(), total_centavos: Centavos }),
  /** Pedidos com problema ainda sem solução (fora de `pedidos_abertos`; cancelados não entram). */
  pedidos_problema_abertos: z.strictObject({
    qtd: z.number().int(),
    total_centavos: Centavos,
    /** Códigos dos pedidos (até 10, em ordem). Se `qtd` for maior, a tela diz "e mais N". */
    codigos: z.array(z.string()),
  }),
  /** Fiado marcado no turno (regra única `fiado_pedidos`: sem pedido com problema), a parte dele já paga (baixa) e o fiado total em aberto da loja. */
  fiado_marcado_centavos: Centavos,
  fiado_marcado_quitado_centavos: Centavos,
  fiado_em_aberto_centavos: Centavos,
  fiado_em_aberto_qtd: z.number().int(),
  total_vendas_centavos: Centavos,
  total_suprimentos_centavos: Centavos,
  total_sangrias_centavos: Centavos,
  total_ajustes_centavos: z.number().int(),
  /**
   * Dinheiro esperado na gaveta: saldo_inicial + suprimentos + dinheiro de vendas do caixa
   * + dinheiro de pedidos + fiado recebido em dinheiro - sangrias.
   */
  saldo_esperado_dinheiro_centavos: Centavos,
  qtd_movimentos: z.number().int(),
  movimentos: z.array(MovimentoSaida),
})
export type CaixaRelatorioSaida = z.infer<typeof CaixaRelatorioSaida>
