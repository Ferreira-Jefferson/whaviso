// "Todas as lojas" do acerto de motoboys: a mesma pessoa que roda em várias lojas aparece uma vez,
// com o total somado e a loja de cada entrega. Só leitura: pagar e ajustar seguem por loja, na
// visão "Esta loja". Só entram as lojas da conta que o usuário enxerga.
import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { ApiError } from '@/shared/api_client'
import { formatarCentavos } from '@/shared/format'
import { Badge, Banner, Button, Card, cn, EmptyState, ErrorState, Skeleton, StatCard } from '@/shared/ui'
import { useAcertoConta } from '../api'
import { dataBr } from '../estados'

interface Props {
  de: string
  ate: string
  /** Estende o "Até" do período até este dia (atalho do aviso de valor depois do período). */
  aoEstender?: (dia: string) => void
}

export function AcertoSomado({ de, ate, aoEstender }: Props) {
  const acerto = useAcertoConta(de, ate, de <= ate)
  const [aberto, setAberto] = useState<string | null>(null)

  if (acerto.isPending) return <Skeleton className="h-24 w-full" />
  if (acerto.isError) {
    const motivo = acerto.error instanceof ApiError && acerto.error.status >= 400 && acerto.error.status < 500
      ? acerto.error.message : undefined
    return <ErrorState descricao={motivo} aoTentarDeNovo={() => void acerto.refetch()} />
  }
  const motoboys = acerto.data.motoboys
  const depoisCentavos = acerto.data.depois_centavos ?? 0
  const depoisDia = acerto.data.depois_a_partir_de ?? null
  const avisoDepois = depoisCentavos !== 0 && depoisDia ? (
    <Banner tom="atencao">
      <span className="flex flex-wrap items-center gap-2">
        <span>
          Há {formatarCentavos(depoisCentavos)} em entregas que entram no próximo acerto (a partir de {dataBr(depoisDia)}).
          O acerto até {dataBr(ate)} já foi pago, então essas entregas ficam para o dia seguinte.
        </span>
        {aoEstender && (
          <Button type="button" variante="secondary" onClick={() => aoEstender(depoisDia)}>
            Incluir até {dataBr(depoisDia)}
          </Button>
        )}
      </span>
    </Banner>
  ) : null
  if (motoboys.length === 0 && avisoDepois) return avisoDepois
  if (motoboys.length === 0) {
    return <EmptyState titulo="Nenhuma entrega no período" descricao="Quando houver entregas nas suas lojas, o acerto somado aparece aqui." />
  }

  return (
    <div className="flex flex-col gap-4">
      {avisoDepois}
      <StatCard rotulo="Total a pagar nas lojas" centavos={acerto.data.a_pagar_centavos} tom="salvia" destaque />
      <ul className="flex flex-col gap-3">
        {motoboys.map((m) => {
          const expandido = aberto === m.motoboy_conta_id
          return (
            <li key={m.motoboy_conta_id}>
              <Card>
                <button
                  type="button"
                  className="flex w-full items-center gap-3 text-left"
                  aria-expanded={expandido}
                  onClick={() => setAberto(expandido ? null : m.motoboy_conta_id)}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-tinta">{m.motoboy_nome}</span>
                    <span className="text-xs text-tinta-2">
                      {m.qtd_entregas} {m.qtd_entregas === 1 ? 'entrega' : 'entregas'} em {m.lojas.length}{' '}
                      {m.lojas.length === 1 ? 'loja' : 'lojas'}
                    </span>
                  </span>
                  <span className="flex flex-col items-end">
                    <span className="tabular text-tinta">{formatarCentavos(m.a_pagar_centavos)}</span>
                    {m.a_pagar_centavos !== m.total_centavos && (
                      <span className="tabular text-xs text-tinta-2">de {formatarCentavos(m.total_centavos)} no período</span>
                    )}
                  </span>
                  <ChevronDown className={cn('size-4 text-tinta-2 transition-transform', expandido && 'rotate-180')} aria-hidden />
                </button>
                {expandido && (
                  <div className="mt-3 flex flex-col gap-3 border-t border-papel-2 pt-3">
                    <ul className="flex flex-col gap-1 text-sm">
                      {m.lojas.map((l) => (
                        <li key={l.motoboy_id} className="flex items-center gap-2">
                          <span className="min-w-0 flex-1 truncate text-tinta">{l.loja_nome}</span>
                          {l.pago && <Badge tom="sucesso">Pago</Badge>}
                          {!l.pago && l.a_pagar_centavos < l.total_centavos && (
                            <Badge tom="atencao">Falta {formatarCentavos(l.a_pagar_centavos)}</Badge>
                          )}
                          <span className="tabular text-tinta-2">{l.qtd_entregas} ent.</span>
                          <span className="tabular w-24 text-right text-tinta">{formatarCentavos(l.total_centavos)}</span>
                        </li>
                      ))}
                    </ul>
                    <ul className="flex flex-col gap-1 text-xs text-tinta-2">
                      {m.lancamentos.map((l) => (
                        <li key={l.id} className="flex items-center gap-2">
                          <span className="tabular flex-none">{dataBr(l.data)}</span>
                          <span aria-hidden className="flex-none">·</span>
                          <span className="min-w-0 flex-1 truncate">
                            {l.loja_nome}
                            {l.descricao ? `: ${l.descricao}` : ''}
                          </span>
                          <span className="tabular">{formatarCentavos(l.valor_centavos)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </Card>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
