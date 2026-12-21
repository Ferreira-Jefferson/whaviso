// Regra dos relatorios (read-model). Sem acesso HTTP; erros de dominio via shared/http_errors.
// Rotulos legiveis e razoes (0..1) calculados aqui; o banco so agrega.
import type { Pool } from '@whaviso/shared/db'
import { hojeSp } from '@whaviso/shared/datas'
import { HttpError } from '../../shared/http_errors'
import { normalizarPeriodo, PeriodoInvalido, type Periodo } from './periodo'
import * as repo from './repo'
import type {
  CancelamentosFiltro, CancelamentosSaida, CoortesSaida, Dimensao, DimensoesSaida, FormasPagamentoSaida,
  FaturamentoSaida, RelatorioPeriodo, SalaoSaida, VendasConsulta, VendasSaida,
} from './schemas'

export interface Ator {
  /** Lojas somadas: so a ativa ou, no modo "todas", as do escopo onde o papel ve relatorios. */
  lojaIds: string[]
  /** true no modo "todas as lojas" (agrupa motoboy pela conta, oferece a dimensao Loja). */
  consolidado: boolean
}

type DimensaoDisponivel = DimensoesSaida['dimensoes'][number]
type DimensaoValor = DimensaoDisponivel['valores'] extends (infer T)[] | null ? T : never

const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']

// Rotulos amigaveis para os valores de enum do pedido (a chave segue sendo o valor cru).
const ROTULO_ORIGEM: Record<string, string> = { whatsapp: 'WhatsApp', ifood: 'iFood', manual: 'Manual', outro: 'Outra plataforma' }
const ROTULO_MODALIDADE: Record<string, string> = { entrega: 'Entrega', retirada: 'Retirada' }

function periodoDe(f: { de?: string | undefined; ate?: string | undefined }): Periodo {
  try {
    return normalizarPeriodo(f.de, f.ate)
  } catch (e) {
    if (e instanceof PeriodoInvalido) throw new HttpError(400, 'periodo_invalido', e.message)
    throw e
  }
}

const janela = (a: Ator, p: Periodo): repo.Janela => ({
  lojaIds: a.lojaIds, consolidado: a.consolidado, inicio: p.inicio, fim: p.fim, de: p.de, ate: p.ate,
})
const saidaPeriodo = (p: Periodo) => ({ de: p.de, ate: p.ate })
/** Custo e lucro do grupo, so das unidades com custo conhecido (ficha completa). Sem nenhuma: null, nunca lucro falso. */
function custoLucro(l: { custo?: number | null; fat_com_custo?: number; qtd_sem_custo?: number }) {
  const custo = l.custo ?? null
  return {
    custo_centavos: custo,
    lucro_centavos: custo === null ? null : (l.fat_com_custo ?? 0) - custo,
    quantidade_sem_custo: l.qtd_sem_custo ?? 0,
  }
}
const razao = (parte: number, total: number): number | null => (total > 0 ? parte / total : null)

function rotulo(dim: Dimensao, chave: string): string {
  if (dim === 'hora') return `${chave}h`
  if (dim === 'dia_semana') return DIAS[Number(chave)] ?? chave
  if (dim === 'origem') return ROTULO_ORIGEM[chave] ?? chave
  if (dim === 'modalidade') return ROTULO_MODALIDADE[chave] ?? chave
  return chave
}

/** Meses inteiros entre 'YYYY-MM' e 'YYYY-MM'. */
function mesesEntre(de: string, ate: string): number {
  const [a1, m1] = de.split('-').map(Number)
  const [a2, m2] = ate.split('-').map(Number)
  return (a2! - a1!) * 12 + (m2! - m1!)
}

export function criarServicoRelatorios(pool: Pool) {
  return {
    /** Montador flexivel: agrupa no grao de item pela dimensao, aplicando os filtros combinados. */
    async vendas(a: Ator, f: VendasConsulta): Promise<VendasSaida> {
      const p = periodoDe(f)
      const j = janela(a, p)
      const [linhas, tot] = await Promise.all([
        repo.vendasFlexivel(pool, j, f.agrupar_por, f.filtros, f.limite),
        repo.totalVendasFiltrado(pool, j, f.filtros),
      ])
      return {
        periodo: saidaPeriodo(p),
        agrupar_por: f.agrupar_por,
        linhas: linhas.map((l) => ({
          chave: l.chave,
          rotulo: l.rotulo ?? rotulo(f.agrupar_por, l.chave),
          pedidos: l.pedidos,
          quantidade: l.quantidade ?? 0,
          faturamento_centavos: l.faturamento,
          ticket_medio_centavos: l.pedidos > 0 ? Math.round(l.faturamento / l.pedidos) : null,
          participacao: razao(l.faturamento, l.total_grupo),
          ...custoLucro(l),
        })),
        total_pedidos: tot.pedidos,
        total_faturamento_centavos: tot.faturamento,
        total_custo_centavos: custoLucro(tot).custo_centavos,
        total_lucro_centavos: custoLucro(tot).lucro_centavos,
        total_quantidade_sem_custo: custoLucro(tot).quantidade_sem_custo,
      }
    },

    /** Catalogo de dimensoes da loja (fixas + grupos de opcao do cardapio) para montar o relatorio. */
    async dimensoes(a: Ator): Promise<DimensoesSaida> {
      // Grupos de opcao sao por loja: no modo consolidado nao entram (nao fazem sentido somados).
      const [grupos, opcoes, motoboys, categorias, lojas] = await Promise.all([
        a.consolidado ? Promise.resolve([]) : repo.gruposOpcaoDaLoja(pool, a.lojaIds),
        a.consolidado ? Promise.resolve([]) : repo.opcoesPorGrupo(pool, a.lojaIds),
        a.consolidado ? repo.motoboysDaConta(pool, a.lojaIds) : repo.motoboysDaLoja(pool, a.lojaIds),
        repo.categoriasDaLoja(pool, a.lojaIds),
        a.consolidado ? repo.lojasPorIds(pool, a.lojaIds) : Promise.resolve([]),
      ])
      const valoresPorGrupo = new Map<string, DimensaoValor[]>()
      for (const o of opcoes) {
        const arr = valoresPorGrupo.get(o.grupo_id) ?? []
        arr.push({ chave: o.nome, rotulo: o.nome })
        valoresPorGrupo.set(o.grupo_id, arr)
      }
      const dimensoes: DimensaoDisponivel[] = [
        { chave: 'dia', rotulo: 'Dia', grupo: 'tempo', filtravel: false, valores: null },
        { chave: 'semana', rotulo: 'Semana', grupo: 'tempo', filtravel: false, valores: null },
        { chave: 'mes', rotulo: 'Mês', grupo: 'tempo', filtravel: false, valores: null },
        { chave: 'hora', rotulo: 'Hora do dia', grupo: 'tempo', filtravel: false, valores: null },
        { chave: 'dia_semana', rotulo: 'Dia da semana', grupo: 'tempo', filtravel: false, valores: null },
        {
          chave: 'origem', rotulo: 'Origem', grupo: 'pedido', filtravel: true,
          valores: Object.entries(ROTULO_ORIGEM).map(([chave, r]) => ({ chave, rotulo: r })),
        },
        {
          chave: 'modalidade', rotulo: 'Entrega ou retirada', grupo: 'pedido', filtravel: true,
          valores: Object.entries(ROTULO_MODALIDADE).map(([chave, r]) => ({ chave, rotulo: r })),
        },
        {
          chave: 'motoboy', rotulo: 'Motoboy', grupo: 'pedido', filtravel: true,
          valores: [
            ...motoboys.map((m) => ({ chave: m.id, rotulo: m.nome })),
            { chave: 'sem', rotulo: 'Sem motoboy' },
          ],
        },
        ...(a.consolidado
          ? [{
            chave: 'loja', rotulo: 'Loja', grupo: 'pedido', filtravel: true,
            valores: lojas.map((l) => ({ chave: l.id, rotulo: l.nome })),
          } as DimensaoDisponivel]
          : []),
        {
          chave: 'categoria', rotulo: 'Categoria', grupo: 'item', filtravel: true,
          valores: [
            ...[...new Map(categorias.map((c) => [c.nome, c])).values()].map((c) => ({ chave: c.nome, rotulo: c.nome })),
            { chave: 'Sem categoria', rotulo: 'Sem categoria' },
          ],
        },
        // Item tem cardinalidade alta: lista aberta (o front filtra por texto quando quiser).
        { chave: 'item', rotulo: 'Item', grupo: 'item', filtravel: true, valores: null },
        ...grupos.map((g): DimensaoDisponivel => ({
          chave: `opcao:${g.id}`, rotulo: g.nome, grupo: 'opcao', filtravel: true,
          valores: valoresPorGrupo.get(g.id) ?? [],
        })),
      ]
      return { dimensoes }
    },

    /** Salao por mesa (comandas fechadas), fora do montador. */
    async salao(a: Ator, f: RelatorioPeriodo): Promise<SalaoSaida> {
      const p = periodoDe(f)
      const j = janela(a, p)
      const [linhas, tot] = await Promise.all([repo.vendasPorMesa(pool, j), repo.totalComandas(pool, j)])
      return {
        periodo: saidaPeriodo(p),
        linhas: linhas.map((l) => ({
          chave: l.chave,
          rotulo: l.rotulo ?? l.chave,
          pedidos: l.pedidos,
          quantidade: 0,
          faturamento_centavos: l.faturamento,
          ticket_medio_centavos: l.pedidos > 0 ? Math.round(l.faturamento / l.pedidos) : null,
          participacao: razao(l.faturamento, l.total_grupo),
          ...custoLucro(l),
        })),
        total_pedidos: tot.pedidos,
        total_faturamento_centavos: tot.faturamento,
      }
    },

    async formasPagamento(a: Ator, f: RelatorioPeriodo): Promise<FormasPagamentoSaida> {
      const p = periodoDe(f)
      const linhas = await repo.formasPagamento(pool, janela(a, p))
      const total = linhas.reduce((s, l) => s + l.valor, 0)
      return {
        periodo: saidaPeriodo(p),
        linhas: linhas.map((l) => ({
          forma: l.forma as FormasPagamentoSaida['linhas'][number]['forma'],
          transacoes: l.transacoes,
          valor_centavos: l.valor,
          participacao: razao(l.valor, total),
        })),
        total_centavos: total,
      }
    },

    /** Faturamento (fonte unica do banco) e ponte ate o caixa: a api devolve as parcelas, a tela so formata. */
    async faturamento(a: Ator, f: RelatorioPeriodo): Promise<FaturamentoSaida> {
      const p = periodoDe(f)
      const r = await repo.ponteCaixa(pool, janela(a, p))
      const faturamento = r.produtos_pedidos + r.produtos_salao
      const totalVendido = faturamento + r.taxa
      return {
        periodo: saidaPeriodo(p),
        produtos_pedidos_centavos: r.produtos_pedidos,
        produtos_salao_centavos: r.produtos_salao,
        faturamento_centavos: faturamento,
        taxa_entrega_centavos: r.taxa,
        total_vendido_centavos: totalVendido,
        sinais_centavos: r.sinais,
        vendas_diretas_caixa_centavos: r.vendas_diretas,
        fiado_recebido_centavos: r.fiado_recebido,
        fiado_das_vendas_centavos: r.fiado_das_vendas,
        a_devolver_centavos: r.a_devolver,
        caixa_centavos: totalVendido + r.sinais + r.vendas_diretas + r.fiado_recebido - r.fiado_das_vendas - r.a_devolver,
      }
    },

    async cancelamentos(a: Ator, f: CancelamentosFiltro): Promise<CancelamentosSaida> {
      const p = periodoDe(f)
      const j = janela(a, p)
      const [t, motivos, motivosCanc] = await Promise.all([
        repo.cancelamentoTotais(pool, j),
        repo.motivosProblema(pool, j, f.limite),
        repo.motivosProblema(pool, j, f.limite, 'cancelado'),
      ])
      return {
        periodo: saidaPeriodo(p),
        total_pedidos: t.pedidos,
        total_problemas: t.problemas,
        taxa_problema: razao(t.problemas, t.pedidos),
        valor_perdido_centavos: t.valor_perdido,
        motivos: motivos.map((m) => ({ motivo: m.motivo, pedidos: m.pedidos, valor_centavos: m.valor })),
        total_cancelados: t.cancelados,
        taxa_cancelamento: razao(t.cancelados, t.pedidos),
        valor_cancelado_centavos: t.valor_cancelado,
        motivos_cancelamento: motivosCanc.map((m) => ({ motivo: m.motivo, pedidos: m.pedidos, valor_centavos: m.valor })),
      }
    },

    async coortes(a: Ator, f: RelatorioPeriodo): Promise<CoortesSaida> {
      const p = periodoDe(f)
      const linhas = await repo.coortes(pool, a.lojaIds, p.de, p.ate)
      const mesAtual = hojeSp().slice(0, 7)
      const porCoorte = new Map<string, Map<number, number>>()
      for (const l of linhas) {
        const m = porCoorte.get(l.coorte) ?? new Map<number, number>()
        m.set(l.offset, l.clientes)
        porCoorte.set(l.coorte, m)
      }
      return {
        periodo: saidaPeriodo(p),
        coortes: [...porCoorte.entries()].map(([mes, m]) => {
          const base = m.get(0) ?? 0
          const limite = Math.min(12, Math.max(0, mesesEntre(mes, mesAtual)))
          return {
            mes,
            clientes: base,
            retencao: Array.from({ length: limite + 1 }, (_, offset) => {
              const clientes = m.get(offset) ?? 0
              return { offset, clientes, taxa: razao(clientes, base) }
            }),
          }
        }),
      }
    },
  }
}
