// Impressão da comanda pelo navegador.
/** Abre a janela de impressão do navegador com a comanda. Um iframe oculto evita o bloqueio de pop-up. */
export function imprimirHtml(html: string): void {
  const quadro = document.createElement('iframe')
  quadro.setAttribute('aria-hidden', 'true')
  quadro.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0'
  quadro.onload = () => {
    quadro.contentWindow?.focus()
    quadro.contentWindow?.print()
    // Dá tempo ao navegador de abrir o diálogo antes de remover o quadro.
    setTimeout(() => quadro.remove(), 60_000)
  }
  quadro.srcdoc = html
  document.body.appendChild(quadro)
}
