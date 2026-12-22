// GERADO POR scripts/gen_contracts a partir de backend/packages/shared/src/contracts/plataforma_painel.ts.
// NAO EDITAR A MAO: rode `npm run gen:contracts` no backend.

// Contratos de borda do modulo plataforma_painel (read-model de crescimento da base para o operador
// Whaviso). Fonte unica; o codegen reemite para o front. Schemas Zod estritos (SEC-081).
// So agregados: nunca conteudo nem volume de uso de loja (SEC-003). Dinheiro em centavos;
// razoes (churn, conversao) em fracao 0..1, `null` quando o denominador e zero (nunca 0 falso).
import { z } from 'zod'
import { estadoNumero } from './numero_estado'
import { Centavos, DataHoraIso } from './primitivos'

const Contagem = z.number().int().nonnegative()
/** Fracao 0..1; `null` = sem base para calcular. */
const Razao = z.number().min(0).max(1).nullable()
/** Mes de referencia America/Sao_Paulo, `YYYY-MM`. */
const MesRef = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/)

export const PainelSerieQuery = z.strictObject({
  meses: z.coerce.number().int().min(1).max(24).default(12),
})
export type PainelSerieQuery = z.infer<typeof PainelSerieQuery>

export const PainelResumo = z.strictObject({
  calculado_em: DataHoraIso,
  mes: MesRef,
  mrr_centavos: Centavos,
  arpa_centavos: Centavos.nullable(),
  lojas_ativas: Contagem,
  contas_ativas: Contagem,
  assinaturas: z.strictObject({
    trial: Contagem,
    ativa: Contagem,
    suspensa: Contagem,
    cancelada: Contagem,
  }),
  /** Pedidos reais (fora de rascunho) da plataforma: hoje e nos últimos 7 dias. */
  pedidos: z.strictObject({ hoje: Contagem, ultimos_7_dias: Contagem }),
  novas_contas_mes: Contagem,
  churn_contas: Razao,
  churn_mrr: Razao,
  inadimplencia: z.strictObject({
    valor_centavos: Centavos,
    contas: Contagem,
  }),
  receita_realizada_centavos: Centavos,
  conversao_funil: Razao,
  conversao_trial: Razao,
})
export type PainelResumo = z.infer<typeof PainelResumo>

export const PainelSerieMes = z.strictObject({
  mes: MesRef,
  mrr_centavos: Centavos,
  assinaturas_ativas: Contagem,
  novas_contas: Contagem,
  cancelamentos: Contagem,
  churn_contas: Razao,
  receita_realizada_centavos: Centavos,
})
export type PainelSerieMes = z.infer<typeof PainelSerieMes>

export const PainelSerie = z.strictObject({
  calculado_em: DataHoraIso,
  /** Sempre true: o MRR passado usa o valor atual da assinatura (nao ha historico de reajuste). */
  mrr_aproximado: z.boolean(),
  meses: z.array(PainelSerieMes),
})
export type PainelSerie = z.infer<typeof PainelSerie>

/** Loja ativa que precisa de atenção do operador. Só identificação e datas, nunca conteúdo. */
export const PainelLojaAlerta = z.strictObject({
  loja_id: z.uuid(),
  loja_nome: z.string(),
  conta_nome: z.string(),
  /** Último pedido da loja; `null` = nunca recebeu pedido. */
  ultimo_pedido_em: DataHoraIso.nullable(),
  /** Falhas de envio nos últimos 7 dias (0 na lista de lojas paradas). */
  falhas_envio_7d: Contagem,
})
export type PainelLojaAlerta = z.infer<typeof PainelLojaAlerta>

export const PainelContaInadimplente = z.strictObject({
  conta_id: z.uuid(),
  conta_nome: z.string(),
  valor_centavos: Centavos,
  faturas: Contagem,
  /** Vencimento mais antigo entre as faturas atrasadas (`YYYY-MM-DD`). */
  vencida_desde: z.string(),
})
export type PainelContaInadimplente = z.infer<typeof PainelContaInadimplente>

/** Loja ativa com etapa obrigatória do onboarding por fazer. */
export const PainelLojaCadastro = z.strictObject({
  loja_id: z.uuid(),
  loja_nome: z.string(),
  conta_id: z.uuid(),
  conta_nome: z.string(),
  faltando: z.array(z.enum(['horario', 'cardapio', 'zona', 'numero'])),
})
export type PainelLojaCadastro = z.infer<typeof PainelLojaCadastro>

/** Loja com número de WhatsApp pausado. */
export const PainelNumeroProblema = z.strictObject({
  loja_id: z.uuid(),
  loja_nome: z.string(),
  conta_id: z.uuid(),
  conta_nome: z.string(),
  status: z.enum(['pausado']),
  /** Estado ja resolvido pela api; o painel so mostra o rotulo. */
  estado: estadoNumero,
})
export type PainelNumeroProblema = z.infer<typeof PainelNumeroProblema>

/** Conta em trial que vence em até `dias_trial_vencendo` dias (ou já passou do prazo). */
export const PainelTrialVencendo = z.strictObject({
  conta_id: z.uuid(),
  conta_nome: z.string(),
  trial_ate: DataHoraIso,
})
export type PainelTrialVencendo = z.infer<typeof PainelTrialVencendo>

export const painelAlertaChaves = [
  'lojas_paradas', 'inadimplentes', 'falhas_envio', 'cadastro_incompleto', 'numeros_com_problema', 'trials_vencendo',
] as const

/** Um cartão de atenção que não está em zero: o console mostra no topo, com a contagem e o link. */
export const PainelAlerta = z.strictObject({
  chave: z.enum(painelAlertaChaves),
  titulo: z.string(),
  /** Total real, sem o corte das listas do painel. */
  quantidade: z.number().int().positive(),
})
export type PainelAlerta = z.infer<typeof PainelAlerta>

export const PainelSaude = z.strictObject({
  calculado_em: DataHoraIso,
  /** Só os cartões fora de zero, em ordem de urgência. */
  alertas: z.array(PainelAlerta),
  /** Dias sem pedido para a loja contar como parada. */
  dias_parada: Contagem,
  lojas_paradas: z.array(PainelLojaAlerta),
  inadimplentes: z.array(PainelContaInadimplente),
  falhas_envio: z.array(PainelLojaAlerta),
  cadastro_incompleto: z.array(PainelLojaCadastro),
  numeros_com_problema: z.array(PainelNumeroProblema),
  /** Janela, em dias, do alerta de trial perto de vencer. */
  dias_trial_vencendo: Contagem,
  trials_vencendo: z.array(PainelTrialVencendo),
})
export type PainelSaude = z.infer<typeof PainelSaude>
