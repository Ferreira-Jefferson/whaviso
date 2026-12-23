// GraficoColunas: gráfico de colunas (série no tempo) em CSS puro, sem lib de gráfico.
// Junta as duas cópias de dashboard e custos. O conjunto é um role="img" com resumo e
// cada coluna tem a dica nativa (title). A trilha fica visível mesmo sem valor, para o
// eixo nunca sumir.
import { cn } from './cn'

export interface ColunaGrafico {
  chave: string
  /** Texto do eixo. */
  rotulo: string
  valor: number
  /** Texto da dica ao passar o mouse (ex.: "14h: 7 pedidos"). */
  dica: string
  destaque?: boolean
}

interface GraficoColunasProps {
  dados: ColunaGrafico[]
  /** Nome acessível do gráfico: diz o que ele mostra. */
  resumo: string
  /** Mostra o texto do eixo a cada N colunas. */
  passo?: number
  /** Cor das colunas (CSS var). */
  cor?: string
  /** Cor própria das colunas em destaque. Sem ela, o destaque é pela força da cor. */
  corDestaque?: string
  /** Topo da escala: `maximo` escreve o maior valor; o objeto traz o texto já formatado. */
  topo?: 'maximo' | { rotulo: string; valor: string }
  className?: string
}

/**
 * @peca GraficoColunas
 * @use Série no tempo (por dia, por hora) em colunas verticais.
 * @nao Comparar categorias: GraficoBarras. Uma só proporção: MeterBar.
 * @exemplo <GraficoColunas resumo="Pedidos por hora" dados={[{ chave: "12", rotulo: "12h", valor: 4, dica: "12h: 4 pedidos" }]} />
 */
export function GraficoColunas({
  dados,
  resumo,
  passo = 1,
  cor = 'var(--color-salvia)',
  corDestaque,
  topo,
  className,
}: GraficoColunasProps) {
  const max = Math.max(1, ...dados.map((d) => d.valor))
  const temDados = dados.some((d) => d.valor > 0)

  // Com cor própria para o destaque, o resto fica inteiro: a tendência continua legível.
  function opacidade(d: ColunaGrafico): number {
    if (corDestaque) return 1
    if (d.destaque === false) return 0.4
    return d.valor === max ? 1 : 0.82
  }

  return (
    <div role="img" aria-label={resumo} className={cn('w-full', className)}>
      {topo === 'maximo' && (
        <div className="mb-1 flex h-4 items-end justify-end">
          {temDados && (
            <span className="tabular text-mini leading-none text-tinta-2">
              máx <span className="text-tinta">{max}</span>
            </span>
          )}
        </div>
      )}
      {typeof topo === 'object' && (
        <div className="mb-2 flex items-center gap-2 text-mini text-tinta-2" aria-hidden>
          <span>{topo.rotulo}</span>
          <span className="h-px flex-1 bg-linha" />
          <span className="tabular">{topo.valor}</span>
        </div>
      )}
      <div className="flex h-40 items-end gap-px border-b border-linha sm:gap-0.5">
        {dados.map((d) => (
          <div
            key={d.chave}
            title={d.dica}
            className="group flex h-full min-w-0 flex-1 items-end rounded-t-sm transition-colors hover:bg-papel-2/70"
          >
            <div
              className="w-full rounded-t-sm transition-[height] duration-300 ease-out group-hover:brightness-95"
              style={{
                height: `${d.valor > 0 ? Math.max(4, (d.valor / max) * 100) : 0}%`,
                backgroundColor: (d.destaque && corDestaque) || cor,
                opacity: opacidade(d),
              }}
            />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex gap-px sm:gap-0.5" aria-hidden>
        {dados.map((d, i) => (
          <span key={d.chave} className="min-w-0 flex-1 overflow-visible whitespace-nowrap text-center text-mini text-tinta-2">
            {i % passo === 0 ? d.rotulo : ''}
          </span>
        ))}
      </div>
    </div>
  )
}
