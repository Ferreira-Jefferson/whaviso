// Regra do painel de crescimento do operador. Sem acesso HTTP aqui. So agregados: nenhum dado de
// loja (conteudo, contato, uso) entra no payload nem em log. Cache em memoria por processo
// (60 s por chave de consulta, sem Redis): o painel nao e tempo real e `calculado_em` informa a idade.
import { estadoPorCodigo } from '@whaviso/shared/contracts'
import type { Pool } from '@whaviso/shared/db'
import * as m from './metricas'
import * as repo from './repo'
import type { Resumo, Saude, Serie } from './schemas'

export const TTL_CACHE_MS = 60_000
/** Dias sem pedido para uma loja ativa contar como parada. */
export const DIAS_LOJA_PARADA = 7
/** Trial a 7 dias ou menos do fim conta como perto de vencer (igual a função painel_trials_vencendo). */
export const DIAS_TRIAL_VENCENDO = 7
/** Teto de linhas por lista do painel (a lista serve para agir, nao para auditar). */
const LIMITE_LISTA = 50

export interface OpcoesPainel {
  /** TTL do cache em ms (testes usam 0 para sempre recalcular). */
  ttlMs?: number
  agora?: () => number
}

export function criarServicoPainel(pool: Pool, opcoes: OpcoesPainel = {}) {
  const ttl = opcoes.ttlMs ?? TTL_CACHE_MS
  const agora = opcoes.agora ?? Date.now
  const cache = new Map<string, { expira: number; valor: unknown }>()

  async function comCache<T>(chave: string, calcular: () => Promise<T>): Promise<T> {
    const hit = cache.get(chave)
    if (hit && hit.expira > agora()) return hit.valor as T
    const valor = await calcular()
    if (ttl > 0) cache.set(chave, { expira: agora() + ttl, valor })
    return valor
  }

  return {
    resumo(): Promise<Resumo> {
      return comCache('resumo', async () => {
        const [ass, lojasAtivas, novasContas, fat, funil, pedidos] = await Promise.all([
          repo.agregarAssinaturas(pool),
          repo.contarLojasAtivas(pool),
          repo.contarNovasContasMes(pool),
          repo.agregarFaturas(pool),
          repo.agregarFunil(pool),
          repo.contarPedidos(pool),
        ])
        return {
          calculado_em: new Date(agora()).toISOString(),
          mes: ass.mes,
          mrr_centavos: ass.mrr_centavos,
          arpa_centavos: m.arpa(ass.mrr_centavos, ass.contas_ativas),
          lojas_ativas: lojasAtivas,
          contas_ativas: ass.contas_ativas,
          assinaturas: {
            trial: ass.trial, ativa: ass.ativa, suspensa: ass.suspensa, cancelada: ass.cancelada,
          },
          pedidos: { hoje: pedidos.hoje, ultimos_7_dias: pedidos.ultimos_7_dias },
          novas_contas_mes: novasContas,
          churn_contas: m.churnContas(ass.cancel_mes, ass.ativas_inicio),
          churn_mrr: m.churnMrr(ass.mrr_cancel_mes_centavos, ass.mrr_inicio_centavos),
          inadimplencia: {
            valor_centavos: fat.inadimplencia_centavos, contas: fat.inadimplencia_contas,
          },
          receita_realizada_centavos: fat.receita_mes_centavos,
          conversao_funil: m.conversaoFunil(funil.ativos, funil.criados),
          conversao_trial: m.conversaoTrial(ass.trials_convertidos, ass.trials_encerrados),
        }
      })
    },

    saude(): Promise<Saude> {
      return comCache('saude', async () => {
        const agoraMs = agora()
        const corte = agoraMs - DIAS_LOJA_PARADA * 86_400_000
        const [lojas, inad, cadastro, numeros, trials] = await Promise.all([
          repo.lerSaudeLojas(pool), repo.listarInadimplentes(pool), repo.lerCadastroLojas(pool),
          repo.lerNumerosProblema(pool), repo.lerTrialsVencendo(pool),
        ])
        const pausadas = new Set(numeros.map((n) => n.loja_id))
        const iso = (d: Date | null) => (d ? new Date(d).toISOString() : null)
        const alerta = (l: repo.LojaSaudeLinha) => ({
          loja_id: l.loja_id,
          loja_nome: l.loja_nome,
          conta_nome: l.conta_nome,
          ultimo_pedido_em: iso(l.ultimo_pedido_em),
          falhas_envio_7d: l.falhas_envio_7d,
        })
        // Loja criada ha menos de 7 dias ainda nao teve tempo de parar.
        const paradas = lojas
          .filter((l) => new Date(l.criada_em).getTime() < corte
            && (!l.ultimo_pedido_em || new Date(l.ultimo_pedido_em).getTime() < corte))
          .sort((a, b) => (a.ultimo_pedido_em ? new Date(a.ultimo_pedido_em).getTime() : 0)
            - (b.ultimo_pedido_em ? new Date(b.ultimo_pedido_em).getTime() : 0))
        const falhas = lojas
          .filter((l) => l.falhas_envio_7d > 0)
          .sort((a, b) => b.falhas_envio_7d - a.falhas_envio_7d)
        // Número pausado não é cadastro incompleto: a loja já aparece em "Número pausado" (helena-r11-002).
        const incompletos = cadastro
          .map((l) => (pausadas.has(l.loja_id) ? { ...l, faltando: l.faltando.filter((f) => f !== 'numero') } : l))
          .filter((l) => l.faltando.length > 0)
        // Cartões fora de zero, com o total real (as listas abaixo são cortadas em LIMITE_LISTA).
        const alertas = [
          { chave: 'numeros_com_problema' as const, titulo: 'Número de WhatsApp pausado', quantidade: numeros.length },
          { chave: 'inadimplentes' as const, titulo: 'Contas inadimplentes', quantidade: inad.length },
          { chave: 'falhas_envio' as const, titulo: 'Lojas com falha de envio', quantidade: falhas.length },
          { chave: 'lojas_paradas' as const, titulo: 'Lojas paradas', quantidade: paradas.length },
          { chave: 'trials_vencendo' as const, titulo: 'Trials perto de vencer', quantidade: trials.length },
          { chave: 'cadastro_incompleto' as const, titulo: 'Lojas com cadastro incompleto', quantidade: incompletos.length },
        ].filter((a) => a.quantidade > 0)
        return {
          calculado_em: new Date(agoraMs).toISOString(),
          alertas,
          dias_parada: DIAS_LOJA_PARADA,
          lojas_paradas: paradas.slice(0, LIMITE_LISTA).map(alerta),
          inadimplentes: inad.slice(0, LIMITE_LISTA),
          falhas_envio: falhas.slice(0, LIMITE_LISTA).map(alerta),
          cadastro_incompleto: incompletos
            .sort((a, b) => new Date(a.criada_em).getTime() - new Date(b.criada_em).getTime())
            .slice(0, LIMITE_LISTA)
            .map((l) => ({
              loja_id: l.loja_id, loja_nome: l.loja_nome, conta_id: l.conta_id, conta_nome: l.conta_nome, faltando: l.faltando,
            })),
          numeros_com_problema: numeros
            .sort((a, b) => a.conta_nome.localeCompare(b.conta_nome) || a.loja_nome.localeCompare(b.loja_nome))
            .slice(0, LIMITE_LISTA)
            .map((n) => ({ ...n, estado: estadoPorCodigo(n.status) })),
          dias_trial_vencendo: DIAS_TRIAL_VENCENDO,
          trials_vencendo: trials
            .sort((a, b) => new Date(a.trial_ate).getTime() - new Date(b.trial_ate).getTime())
            .slice(0, LIMITE_LISTA)
            .map((t) => ({ conta_id: t.conta_id, conta_nome: t.conta_nome, trial_ate: iso(t.trial_ate)! })),
        }
      })
    },

    serie(meses: number): Promise<Serie> {
      return comCache(`serie:${meses}`, async () => {
        const linhas = await repo.serieMensal(pool, meses)
        return {
          calculado_em: new Date(agora()).toISOString(),
          mrr_aproximado: true,
          meses: linhas.map((l) => ({
            mes: l.mes,
            mrr_centavos: l.mrr_centavos,
            assinaturas_ativas: l.assinaturas_ativas,
            novas_contas: l.novas_contas,
            cancelamentos: l.cancelamentos,
            churn_contas: m.churnContas(l.cancelamentos, l.ativas_inicio),
            receita_realizada_centavos: l.receita_centavos,
          })),
        }
      })
    },
  }
}
