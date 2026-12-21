// Normalizacao PURA da mensagem de entrada para o evento do turno, e o mapeamento de uma
// resposta a um id apresentado. O id que o cliente manda e entrada NAO confiavel: so e aceito
// se foi um dos ids que ESTE motor ofereceu no ultimo menu (apresentados), e o id ainda sera
// revalidado contra a loja no node. A resposta numerica mapeia por posicao na lista apresentada.
import { casarOpcao, type OpcaoCasavel } from '@whaviso/shared/texto'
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

/**
 * Resolve a escolha do cliente num menu numerado: id apresentado por clique, número (1-based) ou, com
 * `opcoes`, o texto que casa com o rótulo ou sinônimo de UMA opção apresentada (casador único).
 */
export function escolherDaLista(
  evento: EventoTurno,
  apresentados: readonly string[],
  opcoes?: readonly OpcaoCasavel[],
): string | null {
  if (evento.botaoId && apresentados.includes(evento.botaoId)) return evento.botaoId
  const texto = evento.texto ?? ''
  if (/^\d+$/.test(texto)) {
    const n = Number(texto)
    if (n >= 1 && n <= apresentados.length) return apresentados[n - 1] ?? null
    return null
  }
  if (!opcoes || evento.tipo !== 'texto') return null
  return casarOpcao(texto, opcoes.filter((o) => apresentados.includes(o.id)))
}

/** Resolve a escolha entre botões: o clique num id oferecido, ou o texto que casa com UMA opção oferecida. */
export function escolherBotao(evento: EventoTurno, opcoes: readonly OpcaoCasavel[]): string | null {
  if (evento.botaoId) return opcoes.some((o) => o.id === evento.botaoId) ? evento.botaoId : null
  if (evento.tipo !== 'texto') return null
  return casarOpcao(evento.texto, opcoes)
}

const SIM = ['sim', 's', 'ok', 'pode', 'confirmo', 'isso', 'pode confirmar', 'claro', 'certo', 'confirmar', 'confirmado', 'pode mandar', 'isso mesmo', 'fechado', 'bora']
const NAO = ['nao', 'n', 'cancelar', 'cancela', 'cancelo']
const OPCOES_SIM_NAO: readonly OpcaoCasavel[] = [
  { id: 'sim', textos: SIM },
  { id: 'nao', textos: NAO },
]

/**
 * Resposta curta e comum a uma pergunta de sim/nao ("sim", "ok", "pode", "nao"). Ignora caixa, acento,
 * pontuacao e letra repetida ("simm"). So a frase inteira conta ("sim, mas sem cebola" nao). Retorna
 * null para qualquer outro texto.
 */
export function respostaSimNao(texto: string | null): 'sim' | 'nao' | null {
  if (!texto) return null
  const id = casarOpcao(texto, OPCOES_SIM_NAO, { modo: 'exato' })
  return id === 'sim' || id === 'nao' ? id : null
}

/** true se o cliente clicou exatamente o botao literal `id` (botoes interativos nao indexados). */
export function botaoIgual(evento: EventoTurno, id: string): boolean {
  return evento.botaoId === id
}
