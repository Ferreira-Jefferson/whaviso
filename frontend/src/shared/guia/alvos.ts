// Ponte entre os textos do Guia e a tela: acha os elementos marcados com `data-guia`.
import { useEffect, useState } from 'react'
import { ID_CONTEUDO } from '@/shared/ui/PularConteudo'
import { janelaDoTopo } from '@/shared/ui/janela_topo'

function visivel(el: HTMLElement): boolean {
  if (el.closest('dialog:not([open])')) return false
  return el.checkVisibility?.() ?? true
}

/** Primeiro elemento visível da parte. Com uma janela aberta, só vale o que está nela. */
export function acharAlvo(id: string): HTMLElement | null {
  const raiz = janelaDoTopo() ?? document
  for (const el of raiz.querySelectorAll<HTMLElement>(`[data-guia="${id}"]`)) if (visivel(el)) return el
  return null
}

/** Refaz a leitura a cada mudança da tela, no máximo uma vez por quadro. */
function useLeituraDaTela<T>(ler: () => T, iguais: (a: T, b: T) => boolean, chave: string): T {
  const [valor, setValor] = useState(ler)
  useEffect(() => {
    let quadro = 0
    const atualizar = () => {
      quadro = 0
      setValor((antes) => {
        const agora = ler()
        return iguais(antes, agora) ? antes : agora
      })
    }
    const pedir = () => {
      if (!quadro) quadro = requestAnimationFrame(atualizar)
    }
    atualizar()
    const observador = new MutationObserver(pedir)
    observador.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['open', 'hidden', 'class', 'data-guia'] })
    window.addEventListener('resize', pedir)
    return () => {
      observador.disconnect()
      window.removeEventListener('resize', pedir)
      cancelAnimationFrame(quadro)
    }
    // `chave` resume o que `ler` procura.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave])
  return valor
}

export function useAlvo(id: string | null): HTMLElement | null {
  return useLeituraDaTela(() => (id ? acharAlvo(id) : null), Object.is, id ?? '')
}

/** Quais destes ids estão na tela agora. */
export function usePresentes(ids: readonly string[]): readonly string[] {
  return useLeituraDaTela(
    () => ids.filter((id) => acharAlvo(id)),
    (a, b) => a.join() === b.join(),
    ids.join(),
  )
}

/** Destaca o elemento e o traz para a vista. */
export function useDestaque(el: HTMLElement | null) {
  useEffect(() => {
    if (!el) return
    el.setAttribute('data-guia-foco', '')
    el.scrollIntoView?.({ block: 'center', inline: 'nearest' })
    return () => el.removeAttribute('data-guia-foco')
  }, [el])
}

/** Modo Explorar: na área da tela, o toque só explica. Nada chega aos botões. */
export function useExplorar(ligado: boolean, aoTocar: (id: string | null) => void) {
  useEffect(() => {
    const area = document.getElementById(ID_CONTEUDO)
    if (!ligado || !area) return
    area.setAttribute('data-guia-explorar', '')
    const naArea = (e: Event) => e.target instanceof Element && area.contains(e.target)
    const barrar = (e: Event) => {
      if (!naArea(e)) return
      e.preventDefault()
      e.stopPropagation()
      if (e.type === 'click') aoTocar((e.target as Element).closest<HTMLElement>('[data-guia]')?.dataset['guia'] ?? null)
    }
    // Enter e Espaço ainda viram clique (e o clique é barrado acima). Nos campos, nada é digitado.
    const teclou = (e: KeyboardEvent) => {
      if (!naArea(e) || e.key === 'Tab' || e.key === 'Escape') return
      e.stopPropagation()
      if ((e.target as Element).matches('input, select, textarea')) e.preventDefault()
    }
    const tipos = ['click', 'dblclick', 'mousedown', 'submit', 'dragstart'] as const
    for (const t of tipos) document.addEventListener(t, barrar, true)
    document.addEventListener('keydown', teclou, true)
    return () => {
      area.removeAttribute('data-guia-explorar')
      for (const t of tipos) document.removeEventListener(t, barrar, true)
      document.removeEventListener('keydown', teclou, true)
    }
  }, [ligado, aoTocar])
}
