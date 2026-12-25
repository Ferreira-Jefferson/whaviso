// Ícone de informação com tooltip: explica um campo SEM ocupar uma linha abaixo
// dele (que desalinha grids). Abre no hover e no foco (teclado) e alterna no clique
// (toque). type="button" para nunca submeter o formulário em volta. Acessível:
// botão com aria-label e tooltip ligado por aria-describedby.
//
// O tooltip nasce centralizado no ícone e acima dele. A CamadaFlutuante cuida do resto: não sai da
// tela, não é cortado pela rolagem de uma janela e abre para baixo quando cobriria o título dela.
import { useId, useRef, useState } from 'react'
import { CircleHelp } from 'lucide-react'
import { CamadaFlutuante } from './CamadaFlutuante'

/**
 * @peca InfoHint
 * @use Explicação curta num ícone (?). Dentro de Field, use a prop dica.
 * @nao Informação que a pessoa precisa ler sempre: texto visível ou Banner.
 * @exemplo <InfoHint texto="O que este número conta." />
 */
export function InfoHint({ texto, rotulo }: { texto: string; rotulo?: string }) {
  const id = useId()
  const [aberto, setAberto] = useState(false)
  const btnRef = useRef<HTMLButtonElement>(null)

  return (
    <span className="inline-flex align-middle">
      <button
        ref={btnRef}
        type="button"
        aria-label={rotulo ?? 'Mais informações'}
        aria-describedby={aberto ? id : undefined}
        // No toque, o alvo tem 44px; a margem negativa evita que a linha do rótulo cresça o mesmo tanto.
        className="rounded-full pointer-coarse:-mx-1.5 pointer-coarse:-my-1.5 pointer-coarse:inline-flex pointer-coarse:size-11 pointer-coarse:items-center pointer-coarse:justify-center text-tinta-2 transition-colors hover:text-salvia focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-salvia"
        onMouseEnter={() => setAberto(true)}
        onMouseLeave={() => setAberto(false)}
        onFocus={() => setAberto(true)}
        onBlur={() => setAberto(false)}
        onClick={(e) => {
          e.preventDefault()
          setAberto((v) => !v)
        }}
      >
        <CircleHelp strokeWidth={1.75} className="size-3.5" />
      </button>
      {aberto && (
        <CamadaFlutuante
          como="span"
          ancora={btnRef}
          lado="acima"
          alinhar="centro"
          id={id}
          role="tooltip"
          className="w-52 rounded-lg bg-tinta px-3 py-2 text-xs leading-snug text-papel shadow-lg"
        >
          {texto}
        </CamadaFlutuante>
      )}
    </span>
  )
}
