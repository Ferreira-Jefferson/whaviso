// Seletor de período em pílulas ("últimos N dias"). Só escolhe o número de dias: o cálculo das
// datas (America/Sao_Paulo) é de quem usa.
import { SegmentedControl } from './SegmentedControl'

export interface OpcaoPeriodo {
  dias: number
  rotulo: string
}

interface SeletorPeriodoProps {
  dias: number
  onChange: (dias: number) => void
  opcoes: ReadonlyArray<OpcaoPeriodo>
}

/**
 * @peca SeletorPeriodo
 * @use Escolher o período em dias (últimos N dias).
 * @nao Data exata: DateInput.
 * @exemplo <SeletorPeriodo dias={dias} onChange={setDias} opcoes={opcoes} />
 */
export function SeletorPeriodo({ dias, onChange, opcoes }: SeletorPeriodoProps) {
  return (
    <SegmentedControl
      ariaLabel="Período"
      value={String(dias)}
      onChange={(v) => onChange(Number(v))}
      options={opcoes.map((o) => ({ value: String(o.dias), label: o.rotulo }))}
    />
  )
}
