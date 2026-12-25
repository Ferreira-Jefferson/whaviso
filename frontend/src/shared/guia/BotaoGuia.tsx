import { BookOpen } from 'lucide-react'
import { Button } from '@/shared/ui'
import { useGuia } from './context'

export const ID_BOTAO_GUIA = 'botao-guia'

/** Entrada única do Guia, no topo do painel. */
export function BotaoGuia() {
  const { vista, mudar } = useGuia()
  const ligado = vista !== null
  return (
    <Button
      id={ID_BOTAO_GUIA}
      type="button"
      tamanho="sm"
      variante={ligado ? 'primary' : 'secondary'}
      aria-pressed={ligado}
      onClick={() => mudar(ligado ? null : { tipo: 'inicio' })}
      className="flex-none"
    >
      <BookOpen className="size-4" strokeWidth={1.75} aria-hidden />
      Guia
    </Button>
  )
}
