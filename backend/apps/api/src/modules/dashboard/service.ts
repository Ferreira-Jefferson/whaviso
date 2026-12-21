// Regra do dashboard (read-model). Sem acesso HTTP; erros de dominio via shared/http_errors.
// Papel sem `relatorios:ver` (atendente) recebe so contagens: campos financeiros viram null.
import type { Pool } from '@whaviso/shared/db'
import { HttpError } from '../../shared/http_errors'
import { minutos, razao, ticketMedio } from './metricas'
import { normalizarPeriodo, PeriodoInvalido, type Periodo } from './periodo'
import * as repo from './repo'
import type {
  AtendimentoSaude, DashboardFiltro, DashboardGeral, DashboardResumo, SeriePorDia, SeriePorHora,
  TopItensFiltro, TopItensSaida,
} from './schemas'

export interface Ator {
  /** Lojas somadas: so a loja ativa ou, no modo "todas", as lojas do escopo onde o papel gere pedidos. */
  lojaIds: string[]
  /** true se o papel tem `relatorios:ver` (dono/gerente): libera faturamento e ticket. */
  verFinanceiro: boolean
}

function periodoDe(f: DashboardFiltro): Periodo {
  try {
    return normalizarPeriodo(f.de, f.ate)
  } catch (e) {
    if (e instanceof PeriodoInvalido) throw new HttpError(400, 'periodo_invalido', e.message)
    throw e
  }
}

const janela = (a: Ator, p: Periodo): repo.Janela => ({ lojaIds: a.lojaIds, inicio: p.inicio, fim: p.fim, de: p.de, ate: p.ate })
const saidaPeriodo = (p: Periodo) => ({ de: p.de, ate: p.ate })
const fin = (a: Ator, v: number): number | null => (a.verFinanceiro ? v : null)

export function criarServicoDashboard(pool: Pool) {
  return {
    async resumo(a: Ator, f: DashboardFiltro): Promise<DashboardResumo> {
      const p = periodoDe(f)
      const [r, fat] = await Promise.all([repo.resumo(pool, janela(a, p)), repo.faturamento(pool, janela(a, p))])
      // Fonte unica: funcao `faturamento_periodo` do banco (a mesma dos Relatorios e dos Mais vendidos).
      // Produtos vendidos, SEM taxa de entrega, de pedidos entregues e comandas fechadas do salao.
      // A taxa de entrega sai numa linha a parte; o total e a soma das duas.
      // Ticket medio = o mesmo faturamento dividido por pedidos entregues + comandas fechadas, para o
      // numero fechar com o faturamento do cartao ao lado (patricia-r4: R$ 475 / 4 so de delivery).
      const produtos = fat.pedidos + fat.salao
      const ticket = ticketMedio(produtos, fat.entregues + fat.comandas)
      return {
        periodo: saidaPeriodo(p),
        total_pedidos: r.total,
        por_status: {
          novo: r.novo, em_preparo: r.em_preparo, pronto: r.pronto, saiu_entrega: r.saiu_entrega, entregue: r.entregue,
          problema: r.problema, cancelado: r.cancelado,
        },
        por_origem: { whatsapp: r.whatsapp, ifood: r.ifood, manual: r.manual, outro: r.outro },
        por_modalidade: { entrega: r.entrega, retirada: r.retirada },
        faturamento_realizado_centavos: fin(a, produtos),
        faturamento_salao_centavos: fin(a, fat.salao),
        taxa_entrega_centavos: fin(a, fat.taxa),
        faturamento_total_centavos: fin(a, produtos + fat.taxa),
        faturamento_em_andamento_centavos: fin(a, r.fat_andamento),
        ticket_medio_centavos: a.verFinanceiro ? ticket : null,
        tempo_medio_entrega_minutos: minutos(r.minutos_medio),
      }
    },

    async serieDiaria(a: Ator, f: DashboardFiltro): Promise<SeriePorDia> {
      const p = periodoDe(f)
      const linhas = await repo.seriePorDia(pool, janela(a, p), p.de, p.ate)
      return {
        periodo: saidaPeriodo(p),
        dias: linhas.map((l) => ({
          data: l.data, pedidos: l.pedidos, entregues: l.entregues, faturamento_centavos: fin(a, l.faturamento),
        })),
      }
    },

    async porHora(a: Ator, f: DashboardFiltro): Promise<SeriePorHora> {
      const p = periodoDe(f)
      const linhas = await repo.seriePorHora(pool, janela(a, p))
      return {
        periodo: saidaPeriodo(p),
        horas: linhas.map((l) => ({ hora: l.hora, pedidos: l.pedidos, faturamento_centavos: fin(a, l.faturamento) })),
      }
    },

    async topItens(a: Ator, f: TopItensFiltro): Promise<TopItensSaida> {
      const p = periodoDe(f)
      const linhas = await repo.topItens(pool, janela(a, p), f.limite)
      return {
        periodo: saidaPeriodo(p),
        itens: linhas.map((l) => ({ nome: l.nome, quantidade: l.quantidade, receita_centavos: fin(a, l.receita) })),
      }
    },

    async atendimento(a: Ator, f: DashboardFiltro): Promise<AtendimentoSaude> {
      const p = periodoDe(f)
      const j = janela(a, p)
      const [c, au] = await Promise.all([repo.conversas(pool, j), repo.autonomia(pool, j)])
      return {
        periodo: saidaPeriodo(p),
        conversas_abertas: c.abertas,
        conversas_em_humano: c.em_humano,
        conversas_no_periodo: { ia: c.p_ia, humano: c.p_humano, encerrada: c.p_encerrada },
        pedidos_com_conversa: au.com_conversa,
        pedidos_sem_intervencao_humana: au.sem_humano,
        taxa_autonomia_ia: razao(au.sem_humano, au.com_conversa),
      }
    },

    // Agrega os cinco read-models numa resposta so, resolvidos em paralelo: a pagina paga uma ida
    // em vez de cinco (e o escopo e resolvido uma vez). O filtro de top itens (com `limite`) cobre
    // os demais, que leem so `de`/`ate`. Qualquer erro de periodo propaga igual as rotas individuais.
    async geral(a: Ator, f: TopItensFiltro): Promise<DashboardGeral> {
      const [resumo, serie_diaria, por_hora, top_itens, atendimento] = await Promise.all([
        this.resumo(a, f), this.serieDiaria(a, f), this.porHora(a, f), this.topItens(a, f), this.atendimento(a, f),
      ])
      const por_loja = f.lojas === 'todas' ? await this.porLoja(a, f) : null
      return { resumo, serie_diaria, por_hora, top_itens, atendimento, por_loja }
    },

    /** Quebra por loja da visao "todas as lojas": uma linha por loja do conjunto. */
    async porLoja(a: Ator, f: DashboardFiltro): Promise<NonNullable<DashboardGeral['por_loja']>> {
      const linhas = await repo.porLoja(pool, janela(a, periodoDe(f)))
      return linhas.map((l) => ({
        loja_id: l.loja_id, loja_nome: l.loja_nome, total_pedidos: l.total, entregues: l.entregues,
        // Mesma regra do cartao de resumo: pedidos entregues + salao. A soma das lojas fecha com o total.
        faturamento_realizado_centavos: fin(a, l.fat_realizado + l.fat_salao),
        faturamento_salao_centavos: fin(a, l.fat_salao),
        faturamento_em_andamento_centavos: fin(a, l.fat_andamento),
        ticket_medio_centavos: a.verFinanceiro ? ticketMedio(l.fat_realizado + l.fat_salao, l.entregues + l.comandas_salao) : null,
      }))
    },
  }
}
