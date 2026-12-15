// "Esta loja" ou "Todas as lojas": só aparece para quem tem mais de uma loja. O servidor decide
// quais lojas entram na soma (as da conta que o usuário enxerga); aqui só se escolhe o alcance.
import { SegmentedControl } from '@/shared/ui'
import { useTenant } from './context'

export type Alcance = 'ativa' | 'todas'

interface Props {
  value: Alcance
  onChange: (v: Alcance) => void
}

export function SeletorAlcance({ value, onChange }: Props) {
  const { lojas } = useTenant()
  if (lojas.length < 2) return null
  return (
    <SegmentedControl
      ariaLabel="Lojas"
      value={value}
      onChange={onChange}
      options={[
        { value: 'ativa', label: 'Esta loja' },
        { value: 'todas', label: 'Todas as lojas' },
      ]}
    />
  )
}
