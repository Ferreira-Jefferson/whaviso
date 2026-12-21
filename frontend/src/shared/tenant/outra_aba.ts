// Avisa só quando OUTRA aba do mesmo navegador mostra OUTRA loja (BroadcastChannel). A loja desta aba
// já fica sempre visível no topo, então não há aviso com tempo ao trocar de loja.
import { useEffect, useRef, useState } from 'react'

const CANAL = 'whaviso:loja-ativa'

type Mensagem =
  | { tipo: 'pergunta'; aba: string }
  | { tipo: 'estado'; aba: string; lojaId: string; nome: string }

/** Nome da loja que outra aba mostra, quando difere da desta aba; senão null. */
export function useOutraAbaEmOutraLoja(lojaId: string | null, nome: string | null): string | null {
  const [outras, setOutras] = useState<Record<string, { lojaId: string; nome: string }>>({})
  const abaRef = useRef<string>('')
  if (abaRef.current === '') abaRef.current = Math.random().toString(36).slice(2)
  const canalRef = useRef<BroadcastChannel | null>(null)
  const meuRef = useRef({ lojaId, nome })
  meuRef.current = { lojaId, nome }

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return
    const aba = abaRef.current
    const canal = new BroadcastChannel(CANAL)
    canalRef.current = canal
    const dizerEstado = () => {
      const { lojaId: id, nome: n } = meuRef.current
      if (id) canal.postMessage({ tipo: 'estado', aba, lojaId: id, nome: n ?? '' } satisfies Mensagem)
    }
    canal.onmessage = (e: MessageEvent<Mensagem>) => {
      const m = e.data
      if (!m || m.aba === aba) return
      if (m.tipo === 'pergunta') dizerEstado()
      else if (m.tipo === 'estado') setOutras((o) => ({ ...o, [m.aba]: { lojaId: m.lojaId, nome: m.nome } }))
    }
    canal.postMessage({ tipo: 'pergunta', aba } satisfies Mensagem)
    dizerEstado()
    return () => {
      canal.close()
      canalRef.current = null
    }
  }, [])

  // Esta aba trocou de loja: conta às outras.
  useEffect(() => {
    if (lojaId) canalRef.current?.postMessage({ tipo: 'estado', aba: abaRef.current, lojaId, nome: nome ?? '' } satisfies Mensagem)
  }, [lojaId, nome])

  if (!lojaId) return null
  return Object.values(outras).find((o) => o.lojaId !== lojaId)?.nome ?? null
}
