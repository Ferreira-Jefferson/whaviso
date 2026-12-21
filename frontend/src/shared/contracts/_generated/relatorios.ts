// GERADO POR scripts/gen_contracts a partir de backend/packages/shared/src/contracts/relatorios.ts.
// NAO EDITAR A MAO: rode `npm run gen:contracts` no backend.

// Contratos de borda dos relatorios da loja (BI de fundo, alem do dashboard). Fonte unica; o
// codegen reemite para o front. Dinheiro em centavos (inteiro). Todos os relatorios exigem
// `relatorios:ver` (dono/gerente), por isso nao ha campos financeiros anulaveis. Datas de negocio
// em America/Sao_Paulo; `de`/`ate` inclusivos. Nenhum dado pessoal e devolvido.
import { z } from 'zod'
import { Centavos } from './primitivos'

const DataNegocio = z.iso.date()
const Contagem = z.number().int().nonnegative()

/** Periodo: ausentes = ultimos 30 dias ate hoje (SP). Maximo 366 dias. */
export const RelatorioPeriodo = z.strictObject({
  de: DataNegocio.optional(),
  ate: DataNegocio.optional(),
  /** 'todas' soma as lojas da conta que o usuario enxerga; 'ativa' = so a loja ativa. */
  lojas: z.enum(['ativa', 'todas']).default('ativa'),
})
export type RelatorioPeriodo = z.infer<typeof RelatorioPeriodo>

/** Query do catalogo de dimensoes: so escolhe o alcance (a loja ativa ou todas as lojas). */
export const DimensoesQuery = z.strictObject({ lojas: z.enum(['ativa', 'todas']).default('ativa') })
export type DimensoesQuery = z.infer<typeof DimensoesQuery>

// --- Relatorio de vendas combinavel (montador) -------------------------------
// O usuario escolhe UMA dimensao de agrupamento e zero ou mais filtros. Dimensoes "fixas"
// (abaixo) + dinamicas 'opcao:<grupo_id>', onde <grupo_id> e um grupo de opcao do cardapio da
// loja (Tamanho, Sabor, Adicional...), vindas do cadastro e nao de lista fixa. Tudo medido no
// GRAO DE ITEM (linha do pedido): faturamento = receita dos itens (exclui taxa de entrega e
// descontos de pedido), pedidos = pedidos distintos, unidades = soma das quantidades. Pedidos
// `entregue` apenas. O salao (mesa/comanda) NAO entra aqui: nao se liga a pedido.
export const DimensaoFixa = z.enum([
  'dia', 'semana', 'mes', 'hora', 'dia_semana', 'origem', 'modalidade', 'categoria', 'item', 'motoboy', 'loja',
])
export type DimensaoFixa = z.infer<typeof DimensaoFixa>

const DIMENSOES_FIXAS = new Set<string>(DimensaoFixa.options)
/** 'opcao:<uuid>': agrupar/filtrar pela opcao escolhida dentro desse grupo de opcao da loja. */
export const RE_DIMENSAO_OPCAO = /^opcao:[0-9a-fA-F-]{36}$/
export const Dimensao = z.string().refine(
  (v) => DIMENSOES_FIXAS.has(v) || RE_DIMENSAO_OPCAO.test(v), 'dimensão desconhecida')
export type Dimensao = z.infer<typeof Dimensao>

/** Um filtro: mantem as linhas cuja `dimensao` casa com algum dos `valores` (OU interno). */
export const VendasFiltro = z.strictObject({
  dimensao: Dimensao,
  /** Chaves a manter. Ex.: 'entrega'; nome do item/categoria; 'Grande'; id do motoboy ou 'sem'. */
  valores: z.array(z.string().min(1).max(200)).min(1).max(100),
})
export type VendasFiltro = z.infer<typeof VendasFiltro>

/** Corpo da consulta flexivel (POST): periodo + agrupamento + filtros combinados (E entre eles). */
export const VendasConsulta = RelatorioPeriodo.extend({
  agrupar_por: Dimensao,
  filtros: z.array(VendasFiltro).max(10).default([]),
  limite: z.coerce.number().int().min(1).max(500).default(50),
})
export type VendasConsulta = z.infer<typeof VendasConsulta>

export const PeriodoRelatorio = z.strictObject({ de: DataNegocio, ate: DataNegocio })

export const VendasLinha = z.strictObject({
  /** Valor estavel da dimensao (ex.: '2026-03-10', '14', 'whatsapp', nome do item/opcao, id do motoboy). */
  chave: z.string(),
  rotulo: z.string(),
  /** Pedidos distintos do grupo. */
  pedidos: Contagem,
  /** Unidades (soma das quantidades) do grupo. */
  quantidade: Contagem,
  /** Receita dos itens do grupo (exclui taxa de entrega e descontos de pedido). */
  faturamento_centavos: Centavos,
  /** faturamento / pedidos (receita de itens por pedido do grupo); null se nao houver pedido. */
  ticket_medio_centavos: Centavos.nullable(),
  /** Fatia 0..1 do faturamento do grupo no total do periodo (null se total 0). */
  participacao: z.number().min(0).max(1).nullable(),
  /**
   * Custo da ficha tecnica (com o multiplicador por tamanho) das unidades com custo conhecido. null quando
   * nenhuma unidade do grupo tem ficha completa: a tela mostra "sem custo cadastrado".
   */
  custo_centavos: Centavos.nullable(),
  /** Receita menos custo, so das unidades com custo conhecido. null junto com `custo_centavos`. */
  lucro_centavos: z.number().int().nullable(),
  /** Unidades vendidas sem ficha (ou com insumo sem custo): ficam fora de custo e lucro. */
  quantidade_sem_custo: Contagem,
})

/** Resultado do montador: linhas agrupadas pela dimensao, no grao de item (pedidos `entregue`). */
export const VendasSaida = z.strictObject({
  periodo: PeriodoRelatorio,
  agrupar_por: Dimensao,
  linhas: z.array(VendasLinha),
  total_pedidos: Contagem,
  total_faturamento_centavos: Centavos,
  /** Custo e lucro do universo filtrado (so unidades com custo conhecido); null se nenhuma tem. */
  total_custo_centavos: Centavos.nullable(),
  total_lucro_centavos: z.number().int().nullable(),
  total_quantidade_sem_custo: Contagem,
})
export type VendasSaida = z.infer<typeof VendasSaida>

/**
 * Salao por mesa: comandas FECHADAS do salao agrupadas por mesa. Fonte propria (nao se liga a
 * pedido), por isso fica fora do montador. `quantidade` nas linhas vem 0 (comanda nao tem unidade).
 */
export const SalaoSaida = z.strictObject({
  periodo: PeriodoRelatorio,
  linhas: z.array(VendasLinha),
  total_pedidos: Contagem,
  total_faturamento_centavos: Centavos,
})
export type SalaoSaida = z.infer<typeof SalaoSaida>

// --- Dimensoes disponiveis (alimenta os seletores do montador) ----------------
/** Um valor possivel de uma dimensao, para o seletor de filtro. */
export const DimensaoValor = z.strictObject({ chave: z.string(), rotulo: z.string() })
export type DimensaoValor = z.infer<typeof DimensaoValor>

export const DimensaoGrupoUi = z.enum(['tempo', 'pedido', 'item', 'opcao'])

/** Uma dimensao que a loja pode usar (fixa ou um grupo de opcao do cardapio). */
export const DimensaoDisponivel = z.strictObject({
  chave: Dimensao,
  rotulo: z.string(),
  /** Agrupador visual do seletor. */
  grupo: DimensaoGrupoUi,
  /** Serve como filtro? (dimensoes de tempo nao: use o periodo.) */
  filtravel: z.boolean(),
  /** Valores conhecidos p/ o seletor de filtro; null quando a lista e aberta demais (ex.: item). */
  valores: z.array(DimensaoValor).nullable(),
})
export type DimensaoDisponivel = z.infer<typeof DimensaoDisponivel>

/** Catalogo de dimensoes da loja para montar o relatorio (agrupar e filtrar). */
export const DimensoesSaida = z.strictObject({
  dimensoes: z.array(DimensaoDisponivel),
})
export type DimensoesSaida = z.infer<typeof DimensoesSaida>

export const FormaPagamentoRel = z.enum(['dinheiro', 'credito', 'debito', 'pix', 'outro'])

export const FormasPagamentoSaida = z.strictObject({
  periodo: PeriodoRelatorio,
  linhas: z.array(z.strictObject({
    forma: FormaPagamentoRel,
    transacoes: Contagem,
    valor_centavos: Centavos,
    participacao: z.number().min(0).max(1).nullable(),
  })),
  total_centavos: Centavos,
})
export type FormasPagamentoSaida = z.infer<typeof FormasPagamentoSaida>

export const CancelamentosFiltro = RelatorioPeriodo.extend({
  limite: z.coerce.number().int().min(1).max(100).default(20),
})
export type CancelamentosFiltro = z.infer<typeof CancelamentosFiltro>

/** Pedidos em `problema` e cancelados (motivo obrigatorio no banco), cada tipo agrupado pelo motivo normalizado. */
export const CancelamentosSaida = z.strictObject({
  periodo: PeriodoRelatorio,
  total_pedidos: Contagem,
  total_problemas: Contagem,
  /** problemas / pedidos do periodo (null se nao ha pedido). */
  taxa_problema: z.number().min(0).max(1).nullable(),
  valor_perdido_centavos: Centavos,
  motivos: z.array(z.strictObject({
    motivo: z.string(),
    pedidos: Contagem,
    valor_centavos: Centavos,
  })),
  /** Pedidos cancelados (status cancelado): separados de `total_problemas`. */
  total_cancelados: Contagem,
  taxa_cancelamento: z.number().min(0).max(1).nullable(),
  valor_cancelado_centavos: Centavos,
  motivos_cancelamento: z.array(z.strictObject({
    motivo: z.string(),
    pedidos: Contagem,
    valor_centavos: Centavos,
  })),
})
export type CancelamentosSaida = z.infer<typeof CancelamentosSaida>

/** Coortes mensais de clientes pela data do primeiro pedido valido (nunca expoe cliente). */
export const CoortesSaida = z.strictObject({
  periodo: PeriodoRelatorio,
  coortes: z.array(z.strictObject({
    /** Mes (SP) do primeiro pedido, 'YYYY-MM'. */
    mes: z.string().regex(/^\d{4}-\d{2}$/),
    clientes: Contagem,
    /** offset 0 = mes da estreia (= clientes); so ate o mes corrente, maximo 12. */
    retencao: z.array(z.strictObject({
      offset: z.number().int().min(0).max(12),
      clientes: Contagem,
      taxa: z.number().min(0).max(1).nullable(),
    })),
  })),
})
export type CoortesSaida = z.infer<typeof CoortesSaida>

// --- Faturamento e ponte ate o caixa ---------------------------------------------
// Fonte unica do faturamento (funcao `faturamento_periodo` do banco): a mesma do Dashboard e dos Mais
// vendidos. A api devolve as parcelas da ponte ate o caixa; a tela so formata. Todo valor e positivo;
// o sinal (mais ou menos) de cada parcela esta no nome e na ordem do calculo documentada abaixo.
export const FaturamentoSaida = z.strictObject({
  periodo: z.strictObject({ de: DataNegocio, ate: DataNegocio }),
  /** Produtos dos pedidos entregues (sem taxa de entrega). */
  produtos_pedidos_centavos: Centavos,
  /** Produtos das comandas fechadas do salao. */
  produtos_salao_centavos: Centavos,
  /** Faturamento = produtos dos pedidos + produtos do salao. */
  faturamento_centavos: Centavos,
  /** Taxa de entrega dos pedidos entregues: linha a parte, fora do faturamento. */
  taxa_entrega_centavos: Centavos,
  /** Faturamento mais taxa de entrega. */
  total_vendido_centavos: Centavos,
  /** Mais: sinal e Pix antecipado de pedidos ainda nao entregues (ou cancelados). */
  sinais_centavos: Centavos,
  /** Mais: vendas lancadas direto no caixa, sem pedido. */
  vendas_diretas_caixa_centavos: Centavos,
  /** Mais: fiado recebido (baixa) no periodo. */
  fiado_recebido_centavos: Centavos,
  /** Menos: fiado das vendas do periodo que ainda nao entrou no caixa. */
  fiado_das_vendas_centavos: Centavos,
  /** Menos: sinal e Pix de pedidos cancelados ou com problema, a devolver ao cliente. */
  a_devolver_centavos: Centavos,
  /** total vendido + sinais + vendas diretas + fiado recebido - fiado das vendas - a devolver. */
  caixa_centavos: z.number().int(),
})
export type FaturamentoSaida = z.infer<typeof FaturamentoSaida>
