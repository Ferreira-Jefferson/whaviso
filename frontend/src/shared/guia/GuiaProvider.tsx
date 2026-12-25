// Liga e desliga o Guia. O painel e os textos só são baixados quando a pessoa liga.
import { lazy, Suspense, useMemo, useState, type ReactNode } from 'react'
import { GuiaContext, type GuiaState, type VistaGuia } from './context'
import type { TelaMenu } from './tipos'
import './guia.css'

const PainelGuia = lazy(() => import('./PainelGuia'))

interface Props {
  /** Telas que o cargo abre, na ordem do menu. */
  telas: readonly TelaMenu[]
  /** O cargo tem esta permissão na loja ativa? */
  pode: (permissao: string) => boolean
  children: ReactNode
}

export function GuiaProvider({ telas, pode, children }: Props) {
  const [vista, mudar] = useState<VistaGuia | null>(null)
  const valor = useMemo<GuiaState>(() => ({ vista, mudar }), [vista])
  return (
    <GuiaContext value={valor}>
      {children}
      {vista && (
        <Suspense fallback={null}>
          <PainelGuia vista={vista} telas={telas} pode={pode} />
        </Suspense>
      )}
    </GuiaContext>
  )
}
