import { useEffect, useState, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { BotaoIcone } from './BotaoIcone'
import { CampoBusca } from './CampoBusca'
import { Skeleton } from './Skeleton'
import { cn } from './cn'

export interface ItemBusca {
  id: string
  nome: string
  /** Conteúdo à direita do nome (ex.: um Badge de situação). */
  extra?: ReactNode
}

interface SeletorBuscaProps {
  /** Nome do campo para o leitor de tela. Ex.: "Buscar conta". */
  rotulo: string
  placeholder?: string
  escolhido: { nome: string } | null
  aoEscolher: (id: string) => void
  aoLimpar: () => void
  rotuloLimpar?: string
  /** Recebe o texto digitado depois de 300 ms sem digitar. Passe um setState. */
  aoBuscar: (termo: string) => void
  itens: ReadonlyArray<ItemBusca>
  carregando: boolean
  textoVazio: string
  className?: string
}

const MINIMO = 2

/**
 * @peca SeletorBusca
 * @use Achar um registro pelo nome (conta, loja, cliente) e escolher um, com a escolha visível.
 * @nao Lista curta e fixa é Select. Filtrar a lista da tela é CampoBusca.
 * @exemplo <SeletorBusca rotulo="Buscar conta" escolhido={conta} itens={itens} carregando={false} textoVazio="Nenhuma conta." aoBuscar={setTermo} aoEscolher={escolher} aoLimpar={limpar} />
 */
export function SeletorBusca({
  rotulo,
  placeholder,
  escolhido,
  aoEscolher,
  aoLimpar,
  rotuloLimpar = 'Trocar',
  aoBuscar,
  itens,
  carregando,
  textoVazio,
  className,
}: SeletorBuscaProps) {
  const [texto, setTexto] = useState('')

  useEffect(() => {
    const t = setTimeout(() => aoBuscar(texto), 300)
    return () => clearTimeout(t)
  }, [texto, aoBuscar])

  if (escolhido) {
    return (
      <div className={cn('flex min-h-11 items-center justify-between gap-2 rounded-input border border-linha bg-cartao pl-3 text-sm', className)}>
        <span className="min-w-0 truncate font-medium">{escolhido.nome}</span>
        <BotaoIcone rotulo={rotuloLimpar} onClick={aoLimpar}>
          <X className="size-4" aria-hidden />
        </BotaoIcone>
      </div>
    )
  }

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <CampoBusca rotulo={rotulo} placeholder={placeholder} valor={texto} aoMudar={setTexto} maxLength={80} autoComplete="off" />
      {carregando && <Skeleton className="h-10 w-full" />}
      <p role="status" className="text-xs text-tinta-2 empty:hidden">
        {!carregando && texto.trim().length >= MINIMO && itens.length === 0 ? textoVazio : ''}
      </p>
      {!carregando && itens.length > 0 && (
        <ul className="flex flex-col divide-y divide-linha rounded-input border border-linha">
          {itens.map((i) => (
            <li key={i.id}>
              <button
                type="button"
                onClick={() => aoEscolher(i.id)}
                className="flex min-h-11 w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-sm hover:bg-papel-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-salvia"
              >
                <span className="min-w-0 truncate">{i.nome}</span>
                {i.extra}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
