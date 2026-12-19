// Linha de configuracao com checkbox: alvo de toque amplo (min 44px) e destaque quando marcada.
// Substitui o <label><input> solto nos dialogs por um controle com estrutura e estado visivel.
// Primitivo local do modulo cardapio (candidato a promover para @/shared/ui).
import { cn } from '@/shared/ui'

interface Props {
  checked: boolean
  onChange: (valor: boolean) => void
  /** Texto do controle (ex.: "O atendente pode sugerir este item"). */
  titulo: string
  /** Linha de ajuda sob o título. */
  dica?: string
  disabled?: boolean
}

export function CampoCheck({ checked, onChange, titulo, dica, disabled = false }: Props) {
  return (
    <label
      className={cn(
        'flex min-h-11 select-none items-center gap-3 rounded-input border px-3 py-2.5',
        disabled ? 'cursor-not-allowed opacity-70' : 'cursor-pointer',
        'text-sm font-medium text-tinta transition-colors',
        checked ? 'border-salvia bg-salvia-claro/40' : 'border-linha hover:bg-papel-2',
      )}
    >
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="size-4 flex-none rounded border-linha text-salvia focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-salvia"
      />
      <span className="flex min-w-0 flex-col">
        {titulo}
        {dica && <span className="text-xs font-normal text-tinta-2">{dica}</span>}
      </span>
    </label>
  )
}
