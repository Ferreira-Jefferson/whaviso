// GraficoColunas: gráfico de colunas (série no tempo) em CSS puro, sem lib de gráfico.
// Junta as duas cópias de dashboard e custos. A dica da coluna aparece no mouse, no toque
// e no teclado. A área das colunas é uma parada só de Tab (as setas andam entre elas), e o
// leitor de tela recebe todas as dicas numa lista. A trilha fica visível mesmo sem valor,
// para o eixo nunca sumir.
import { useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react'
import { cn } from './cn'

export interface ColunaGrafico {
  chave: string
  /** Texto do eixo. */
  rotulo: string
  valor: number
  /** Rótulo e valor por extenso (ex.: "14h: 7 pedidos"). */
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
  const [ativa, setAtiva] = useState<number | null>(null)
  const escolhida = ativa === null ? undefined : dados[ativa]
  const ultima = dados.length - 1

  /** Ao receber o foco, começa pela coluna em destaque; sem destaque, pela última. */
  function aoFocar() {
    const destaque = dados.findIndex((d) => d.destaque)
    setAtiva((a) => a ?? (destaque >= 0 ? destaque : ultima))
  }

  function aoTeclar(e: KeyboardEvent<HTMLDivElement>) {
    const de = ativa ?? ultima
    const para = { ArrowLeft: de - 1, ArrowRight: de + 1, Home: 0, End: ultima }[e.key]
    if (e.key === 'Escape') setAtiva(null)
    if (para === undefined) return
    e.preventDefault()
    setAtiva(Math.min(ultima, Math.max(0, para)))
  }

  function indiceDe(alvo: EventTarget): number | null {
    const coluna = (alvo as Element).closest<HTMLElement>('[data-coluna]')
    return coluna ? Number(coluna.dataset.coluna) : null
  }

  // Clique, e não "pointerdown": rolar a página a partir do gráfico não escolhe coluna.
  function aoClicar(e: MouseEvent) {
    const i = indiceDe(e.target)
    if (i !== null) setAtiva(i)
  }

  function aoPassar(e: PointerEvent) {
    const i = indiceDe(e.target)
    if (e.pointerType === 'mouse' && i !== null) setAtiva(i)
  }

  // Com cor própria para o destaque, o resto fica inteiro: a tendência continua legível.
  function opacidade(d: ColunaGrafico): number {
    if (corDestaque) return 1
    if (d.destaque === false) return 0.4
    return d.valor === max ? 1 : 0.82
  }

  return (
    <div role="group" aria-label={resumo} className={cn('w-full', className)}>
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
      <div className="relative">
        <div
          role="group"
          aria-label="Colunas: use as setas para ler cada valor"
          tabIndex={0}
          onFocus={aoFocar}
          onBlur={() => setAtiva(null)}
          onKeyDown={aoTeclar}
          onClick={aoClicar}
          onPointerOver={aoPassar}
          onPointerLeave={(e) => e.pointerType === 'mouse' && setAtiva(null)}
          className="flex h-40 items-end gap-px border-b border-linha focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-salvia sm:gap-0.5"
        >
          {dados.map((d, i) => (
            <div
              key={d.chave}
              data-coluna={i}
              aria-hidden
              className={cn(
                'flex h-full min-w-0 flex-1 items-end rounded-t-sm transition-colors',
                i === ativa && 'bg-papel-2',
              )}
            >
              <div
                className={cn('w-full rounded-t-sm transition-[height] duration-300 ease-out', i === ativa && 'brightness-90')}
                style={{
                  height: `${d.valor > 0 ? Math.max(4, (d.valor / max) * 100) : 0}%`,
                  backgroundColor: (d.destaque && corDestaque) || cor,
                  opacity: opacidade(d),
                }}
              />
            </div>
          ))}
        </div>
        {/* O balão fica no lado oposto ao da coluna escolhida, para não cobrir o que se lê. */}
        <p
          role="status"
          className={cn(
            'pointer-events-none absolute top-0 flex max-w-[70%]',
            ativa !== null && ativa > ultima / 2 ? 'left-0' : 'right-0',
          )}
        >
          {escolhida && (
            <span className="tabular rounded-input border border-linha bg-cartao px-2 py-1 text-mini text-tinta shadow-sm">
              {escolhida.dica}
            </span>
          )}
        </p>
      </div>
      <ul className="sr-only">
        {dados.map((d) => (
          <li key={d.chave}>{d.dica}</li>
        ))}
      </ul>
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
