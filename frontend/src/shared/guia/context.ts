import { createContext, useContext } from 'react'

export type VistaGuia =
  | { tipo: 'inicio' }
  | { tipo: 'explorar'; parte: string | null }
  /** `passo` igual ao total de passos = fim. */
  | { tipo: 'tarefa'; tarefa: string; passo: number }

export interface GuiaState {
  /** null = desligado. O Guia sempre começa desligado. */
  vista: VistaGuia | null
  mudar: (vista: VistaGuia | null) => void
}

export const GuiaContext = createContext<GuiaState | null>(null)

export function useGuia(): GuiaState {
  const ctx = useContext(GuiaContext)
  if (!ctx) throw new Error('useGuia deve ser usado dentro de <GuiaProvider>.')
  return ctx
}
