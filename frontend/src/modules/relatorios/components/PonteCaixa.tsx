// Ponte do faturamento até o caixa. A api devolve cada parcela; aqui só formata e mostra o sinal.
// Substitui o aviso de que o total do relatório não é o do caixa: agora a tela mostra a conta.
import { Card, SectionHeader, Skeleton, Dado, cn } from '@/shared/ui'
import { formatarCentavos } from '@/shared/format'
import { useFaturamento } from '../api'
import type { Periodo } from '../periodo'
import { linhasDaPonte } from '../ponte'
import { ErroRelatorio } from './ErroRelatorio'

export function PonteCaixa({ periodo }: { periodo: Periodo }) {
  const q = useFaturamento(periodo)
  if (q.isError) return <ErroRelatorio erro={q.error} aoTentarDeNovo={() => void q.refetch()} />
  return (
    <div className="grid gap-3" data-testid="ponte-secao">
      <SectionHeader titulo="Do faturamento até o caixa" />
      <Card>
        {q.isPending || !q.data ? (
          <div className="grid gap-2" aria-busy="true" aria-label="Carregando a ponte até o caixa">
            <Skeleton className="h-5 w-full" />
            <Skeleton className="h-5 w-10/12" />
            <Skeleton className="h-5 w-9/12" />
          </div>
        ) : (
          <dl className="grid gap-1.5 text-sm">
            {linhasDaPonte(q.data).map((l) => (
              <Dado
                key={l.chave}
                rotulo={`${l.sinal === '+' ? 'Mais: ' : l.sinal === '-' ? 'Menos: ' : ''}${l.rotulo}`}
                className={cn('[&>dt]:min-w-0 [&>dt]:max-w-none [&>dt]:flex-auto', l.destaque && 'border-t border-linha/60 pt-1.5 font-medium')}
                classNameValor="tabular flex-none"
              >
                <span data-testid={`ponte-${l.chave}`}>{formatarCentavos(l.valor)}</span>
              </Dado>
            ))}
          </dl>
        )}
        <p className="mt-3 text-xs text-tinta-2">
          Pedidos entram pela data de criação; fiado e vendas diretas, pela data do lançamento.
        </p>
      </Card>
    </div>
  )
}
