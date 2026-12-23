// Primeiro foco da página: o Tab mostra o atalho que leva direto ao conteúdo, sem passar pelo menu.
import type { MouseEvent } from 'react'

export const ID_CONTEUDO = 'conteudo'

/**
 * @peca PularConteudo
 * @use Atalho de teclado para o conteúdo. Só nos layouts.
 * @nao Telas não usam esta peça.
 * @exemplo <PularConteudo />
 */
export function PularConteudo() {
  // Foca sem gravar "#conteudo" na URL, que o roteador trataria como navegação.
  function pular(e: MouseEvent) {
    e.preventDefault()
    document.getElementById(ID_CONTEUDO)?.focus()
  }
  return (
    <a
      href={`#${ID_CONTEUDO}`}
      onClick={pular}
      className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-pill focus:bg-salvia focus:px-4 focus:py-3 focus:text-sm focus:font-bold focus:text-papel"
    >
      Pular para o conteúdo
    </a>
  )
}
