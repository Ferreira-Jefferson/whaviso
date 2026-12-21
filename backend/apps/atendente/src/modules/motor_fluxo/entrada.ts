// Normalizacao PURA da mensagem de entrada para o evento do turno, e o mapeamento de uma
// resposta a um id apresentado. O id que o cliente manda e entrada NAO confiavel: so e aceito
// se foi um dos ids que ESTE motor ofereceu no ultimo menu (apresentados), e o id ainda sera
// revalidado contra a loja no node. A resposta numerica mapeia por posicao na lista apresentada.
import type { EventoTurno } from './tipos'

export interface MensagemEntradaRow {
  tipo: string
  conteudo: string | null
}

export function normalizarMensagem(row: MensagemEntradaRow): EventoTurno {
  const conteudo = row.conteudo?.trim() || null
  if (row.tipo === 'interativo') return { tipo: 'botao', texto: null, botaoId: conteudo }
  if (row.tipo === 'texto') return { tipo: 'texto', texto: conteudo, botaoId: null }
  return { tipo: 'outro', texto: conteudo, botaoId: null }
}

/** Resolve a escolha do cliente num menu numerado: id apresentado por clique ou numero (1-based). */
export function escolherDaLista(evento: EventoTurno, apresentados: readonly string[]): string | null {
  if (evento.botaoId && apresentados.includes(evento.botaoId)) return evento.botaoId
  const texto = evento.texto ?? ''
  if (/^\d+$/.test(texto)) {
    const n = Number(texto)
    if (n >= 1 && n <= apresentados.length) return apresentados[n - 1] ?? null
  }
  return null
}

const RESPOSTAS_SIM = new Set(['sim', 's', 'ok', 'pode', 'confirmo', 'isso', 'pode confirmar', 'claro', 'certo', 'confirmar'])
const RESPOSTAS_NAO = new Set(['nao', 'n', 'cancelar', 'cancela', 'cancelo'])

/** Minúsculas, sem acento, sem pontuação e com espaços colapsados: base de toda comparação de texto livre. */
export function normalizarTexto(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Resposta curta e comum a uma pergunta de sim/nao ("sim", "ok", "pode", "nao"). Ignora caixa, acento e
 * pontuacao. So a frase inteira conta ("sim, mas sem cebola" nao). Retorna null para qualquer outro texto.
 */
export function respostaSimNao(texto: string | null): 'sim' | 'nao' | null {
  if (!texto) return null
  const t = normalizarTexto(texto)
  if (RESPOSTAS_SIM.has(t)) return 'sim'
  if (RESPOSTAS_NAO.has(t)) return 'nao'
  return null
}

/** true se o cliente clicou exatamente o botao literal `id` (botoes interativos nao indexados). */
export function botaoIgual(evento: EventoTurno, id: string): boolean {
  return evento.botaoId === id
}

/**
 * O texto pede uma pessoa ("falar com atendente", "humano", "quero uma pessoa")? Heuristica pura e
 * conservadora: so palavras de pedido explicito, sem acento e sem caixa. Vale em qualquer menu.
 */
export function pedeHumano(texto: string | null): boolean {
  if (!texto) return false
  const t = texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (/\b(humano|humana|atendente|atendimento humano)\b/.test(t)) return true
  return /\b(falar|conversar|chamar|passa|passar|quero|preciso)\b.*\b(pessoa|gente|alguem|dono|dona|gerente)\b/.test(t)
}
