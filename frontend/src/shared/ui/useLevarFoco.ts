// Quando o botão usado some da tela (abrir o caixa, criar a corrida), o foco do teclado cai no
// <body> e a pessoa recomeça do topo. A tela diz para onde ele vai assim que isso acontecer.
import { useCallback, useEffect, useRef } from 'react'

type PegarDestino = () => HTMLElement | null | undefined

function focoPerdido(): boolean {
  const atual = document.activeElement
  // O botão de uma janela já fechada ainda pode constar como ativo até o próximo quadro.
  return !atual || atual === document.body || !atual.isConnected || atual.closest('dialog:not([open])') != null
}

/**
 * Devolve `levarFoco(pegarDestino)`. O foco só muda se ele se perder e se o destino existir.
 * Tecla ou toque da pessoa depois do pedido cancela: ela já escolheu outro lugar.
 */
export function useLevarFoco() {
  const destino = useRef<PegarDestino | null>(null)
  const soltar = useRef<() => void>(() => undefined)

  useEffect(() => {
    if (!destino.current || !focoPerdido()) return
    const el = destino.current()
    if (!el) return
    destino.current = null
    soltar.current()
    el.focus()
  })
  useEffect(() => () => soltar.current(), [])

  return useCallback((pegar: PegarDestino) => {
    soltar.current()
    destino.current = pegar
    const desistir = () => {
      destino.current = null
      soltar.current()
    }
    window.addEventListener('keydown', desistir, true)
    window.addEventListener('pointerdown', desistir, true)
    soltar.current = () => {
      window.removeEventListener('keydown', desistir, true)
      window.removeEventListener('pointerdown', desistir, true)
    }
  }, [])
}
