// Liga o Field aos controles que precisam saber o rótulo visível (Select e SegmentedControl).
import { createContext } from 'react'

export interface CampoCtxValor {
  /** id que o Field entrega ao controle; o <label> visível aponta para ele. */
  id: string
  /** id do elemento com o texto do rótulo. */
  rotuloId: string
  /** O Field é um grupo (fieldset), não um controle único. */
  grupo: boolean
}

export const CampoCtx = createContext<CampoCtxValor | null>(null)
