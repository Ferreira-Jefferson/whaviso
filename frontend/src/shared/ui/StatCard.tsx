// StatCard: o quadro de número do app (dinheiro, contagem, percentual ou texto já formatado).
// Valor em tabular-nums; tom suave (nunca alarmista). Linguagem das Regras de Ouro vive em quem
// o usa (rótulos), não aqui. Contador de cabeçalho de tela é o Contador.
import type { ReactNode } from 'react'
import { Card } from './Card'
import { MoneyText } from './MoneyText'
import { Skeleton } from './Skeleton'
import { cn } from './cn'

type Tom = 'salvia' | 'folha' | 'ambar' | 'barro' | 'neutro'

const COR_VALOR: Record<Tom, string> = {
  salvia: 'text-salvia',
  folha: 'text-folha-texto',
  ambar: 'text-ambar-numero',
  barro: 'text-barro-texto',
  neutro: 'text-tinta',
}

// Chip do ícone: tom suave da própria métrica.
const CHIP: Record<Tom, string> = {
  salvia: 'bg-salvia/10 text-salvia',
  folha: 'bg-folha/10 text-folha',
  ambar: 'bg-ambar/10 text-ambar',
  barro: 'bg-barro/10 text-barro',
  neutro: 'bg-papel-2 text-tinta-2',
}

interface StatCardProps {
  rotulo: string
  /** Valor monetário (centavos). Use quando a métrica é dinheiro. */
  centavos?: number
  /**
   * Valor já formatado (contagem, texto, percentual). Tem prioridade sobre `centavos`.
   * `null` = métrica indisponível para o cargo: mostra traço e `textoIndisponivel`.
   */
  valor?: ReactNode
  /** O `valor` é uma frase, não um número (ex.: "sem custo cadastrado"): sai no tamanho de texto. */
  valorTexto?: boolean
  /** Texto auxiliar (ex.: "3 pedidos"). */
  detalhe?: string
  /** Explicação mostrada no lugar do detalhe quando `valor` é `null`. */
  textoIndisponivel?: string
  icone?: ReactNode
  /** Ícone dentro de um círculo no tom da métrica (painéis com grade de métricas). */
  iconeEmChip?: boolean
  tom?: Tom
  /** Realça a métrica principal: número maior + anel sutil. */
  destaque?: boolean
  /** Quadro pequeno para dentro de janelas: sem Card, fundo papel. Ignora `tom` e `destaque`. */
  compacto?: boolean
  className?: string
  /**
   * True só quando ainda não há dado em cache (equivalente a `isLoading`, nunca
   * `isFetching`): mostra um Skeleton na linha do valor sem desmontar o card inteiro. Um
   * refetch em segundo plano (troca de período com `placeholderData: keepPreviousData`,
   * poller de versão) mantém o valor anterior em tela, sem "piscar".
   */
  carregando?: boolean
  /** Marca do Guia (`data-guia`): a parte que o modo Explorar explica. */
  guia?: string
}

/**
 * @peca StatCard
 * @use Quadro de número num painel: dinheiro, contagem ou percentual.
 * @nao Contador no cabeçalho da tela: Contador.
 * @exemplo <StatCard rotulo="Vendas" centavos={12500} carregando={isPending} />
 */
export function StatCard({
  rotulo,
  centavos,
  valor,
  valorTexto = false,
  detalhe,
  textoIndisponivel = 'Disponível para dono e gerente.',
  icone,
  iconeEmChip = false,
  tom = 'neutro',
  destaque = false,
  compacto = false,
  className,
  carregando = false,
  guia,
}: StatCardProps) {
  if (compacto) {
    return (
      <div className={cn('flex flex-col gap-1 rounded-input border border-linha bg-papel-2 p-3', className)}>
        <span className="flex items-center gap-1 text-xs text-tinta-2">
          {icone}
          {rotulo}
        </span>
        <span className="text-base font-semibold text-tinta">{valor}</span>
      </div>
    )
  }

  const indisponivel = valor === null
  const tamanho = destaque ? 'text-3xl' : 'text-2xl'
  const apoio = indisponivel && !carregando ? textoIndisponivel : detalhe
  return (
    <Card data-guia={guia} className={cn('flex flex-col gap-2', destaque && 'ring-1 ring-salvia/15', className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm text-tinta-2">{rotulo}</span>
        {icone &&
          (iconeEmChip ? (
            <span
              className={cn(
                'inline-flex size-8 flex-none items-center justify-center rounded-full',
                CHIP[indisponivel ? 'neutro' : tom],
              )}
            >
              {icone}
            </span>
          ) : (
            <span className="text-tinta-2">{icone}</span>
          ))}
      </div>
      {carregando ? (
        <Skeleton className={cn(destaque ? 'h-9 w-28' : 'h-8 w-24')} />
      ) : indisponivel ? (
        <span className={cn('tabular text-tinta-2', tamanho)}>-</span>
      ) : valorTexto ? (
        <span className="text-base text-tinta-2">{valor}</span>
      ) : valor !== undefined ? (
        <span className={cn('tabular', tamanho, COR_VALOR[tom])}>{valor}</span>
      ) : (
        <MoneyText centavos={centavos ?? 0} className={cn(tamanho, COR_VALOR[tom])} />
      )}
      {apoio && <span className="text-xs text-tinta-2">{apoio}</span>}
    </Card>
  )
}
