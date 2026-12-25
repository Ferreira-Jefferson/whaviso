// Qual janela modal está por cima de todas. A ordem no DOM não basta: uma janela escrita antes na
// página pode abrir depois e cobrir a outra. Por isso a ordem é a de abertura.
const ordem = new WeakMap<Element, number>()
let contador = 0

/** Abre como modal e anota a ordem. As janelas de shared/ui abrem todas por aqui. */
export function abrirModal(el: HTMLDialogElement) {
  ordem.set(el, ++contador)
  el.showModal()
}

/** A janela aberta por último e ainda aberta; null sem janela. Sem ordem anotada, vale a do DOM. */
export function janelaDoTopo(): HTMLElement | null {
  let topo: HTMLElement | null = null
  for (const el of document.querySelectorAll<HTMLElement>('dialog[open]')) {
    if (!topo || (ordem.get(el) ?? 0) >= (ordem.get(topo) ?? 0)) topo = el
  }
  return topo
}

/** Avisa a cada mudança de janela: abriu, fechou ou saiu da página. Devolve o cancelamento. */
export function aoMudarJanela(avisar: () => void): () => void {
  const observador = new MutationObserver(avisar)
  observador.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['open'] })
  return () => observador.disconnect()
}
