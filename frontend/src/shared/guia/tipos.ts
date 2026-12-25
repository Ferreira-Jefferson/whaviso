// Conteúdo do Guia: o painel, a busca e o manual em PDF leem os mesmos textos.
import type { ChavePermissao } from '@/shared/permissoes'

export type TelaGuia = 'pedidos' | 'caixa' | 'cardapio'

/** Parte da tela que o modo Explorar explica. O `id` é o valor de `data-guia` no elemento. */
export interface ParteGuia {
  id: string
  titulo: string
  oQueE: string
  quandoUsar: string
}

export interface PassoGuia {
  /** `data-guia` do elemento destacado. */
  alvo: string
  texto: string
  /** O passo termina sozinho quando o alvo do passo seguinte aparece (ex.: o toque abre uma janela). */
  avancaSozinho?: boolean
  /** O que dizer quando o alvo não está na tela. */
  seFaltar?: string
}

export interface TarefaGuia {
  id: string
  tela: TelaGuia
  /** Completa a frase "Como...": começa com verbo no infinitivo. */
  titulo: string
  /** Outras palavras que a pessoa usa para pedir isto. */
  palavras: string
  permissao: ChavePermissao
  passos: readonly PassoGuia[]
}

export interface ConteudoTela {
  tela: TelaGuia
  nome: string
  resumo: string
  partes: readonly ParteGuia[]
  tarefas: readonly TarefaGuia[]
}

/** Tela do menu que o cargo abre (vem do registro de rotas do app). */
export interface TelaMenu {
  caminho: string
  rotulo: string
  descricao: string
}
