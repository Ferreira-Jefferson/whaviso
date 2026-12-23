import type { InputHTMLAttributes } from 'react'
import { Search } from 'lucide-react'
import { cn } from './cn'
import { Input } from './Input'

interface CampoBuscaProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type' | 'aria-label'> {
  valor: string
  aoMudar: (texto: string) => void
  /** Nome do campo para o leitor de tela. Ex.: "Buscar clientes". */
  rotulo: string
  /** Classes do contêiner (ex.: a largura). */
  className?: string
}

/**
 * @peca CampoBusca
 * @use Campo de busca com lupa, acima de uma lista ou no cabeçalho da tela.
 * @nao Para buscar e escolher um só registro, use SeletorBusca.
 * @exemplo <CampoBusca rotulo="Buscar clientes" placeholder="Buscar por nome" valor={busca} aoMudar={setBusca} />
 */
export function CampoBusca({ valor, aoMudar, rotulo, className, ...rest }: CampoBuscaProps) {
  return (
    <div className={cn('relative', className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-tinta-2" aria-hidden />
      <Input type="search" value={valor} onChange={(e) => aoMudar(e.target.value)} aria-label={rotulo} className="min-h-11 pl-9" {...rest} />
    </div>
  )
}
