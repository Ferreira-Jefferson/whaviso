// Pedidos com problema e pedidos cancelados, cada grupo separado e agrupado pelo motivo informado.
import { Ban, CircleAlert, Percent, Wallet } from 'lucide-react'
import { Card, EmptyState, MeterBar, SectionHeader, Skeleton, StatCard } from '@/shared/ui'
import { formatarCentavos } from '@/shared/format'
import { useCancelamentos } from '../api'
import type { Periodo } from '../periodo'
import { ErroRelatorio } from './ErroRelatorio'

interface Motivo { motivo: string; pedidos: number; valor_centavos: number }

function ListaMotivos({ titulo, vazio, carregando, motivos }: { titulo: string; vazio: string; carregando: boolean; motivos: Motivo[] | undefined }) {
  const maxValor = Math.max(1, ...(motivos ?? []).map((m) => m.valor_centavos))
  return (
    <Card>
      <SectionHeader titulo={titulo} />
      <div className="mt-3">
        {carregando ? (
          <div className="grid gap-2" aria-busy="true"><Skeleton className="h-6 w-full" /><Skeleton className="h-6 w-2/3" /></div>
        ) : motivos && motivos.length === 0 ? (
          <EmptyState icone={<CircleAlert className="size-7" aria-hidden />} titulo={vazio} descricao="Os pedidos aparecem aqui, agrupados pelo motivo." />
        ) : (
          <ul className="flex flex-col gap-3.5">
            {motivos?.map((m) => (
              <li key={m.motivo} className="text-sm">
                <div className="flex items-baseline gap-3">
                  <span className="min-w-0 flex-1 break-words text-tinta first-letter:uppercase">{m.motivo}</span>
                  <span className="tabular flex-none text-tinta-2">{m.pedidos} {m.pedidos === 1 ? 'pedido' : 'pedidos'}</span>
                  <span className="tabular w-24 flex-none text-right text-tinta">{formatarCentavos(m.valor_centavos)}</span>
                </div>
                <MeterBar valor={Math.max(3, Math.round((m.valor_centavos / maxValor) * 100))} tom="barro" className="mt-1.5" />
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  )
}

const pct = (r: number | null) => (r === null ? '-' : `${(r * 100).toFixed(1).replace('.', ',')}%`)

export function SecaoCancelamentos({ periodo }: { periodo: Periodo }) {
  const q = useCancelamentos(periodo)
  const d = q.data

  if (q.isError) return <ErroRelatorio erro={q.error} aoTentarDeNovo={() => void q.refetch()} />

  return (
    <div className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard rotulo="Pedidos com problema" carregando={q.isPending} valor={d ? String(d.total_problemas) : null} tom="barro" icone={<CircleAlert className="size-4" aria-hidden />} detalhe={d ? `de ${d.total_pedidos} no período` : undefined} />
        <StatCard rotulo="Taxa de problema" carregando={q.isPending} valor={d ? pct(d.taxa_problema) : null} icone={<Percent className="size-4" aria-hidden />} />
        <StatCard rotulo="Valor perdido" carregando={q.isPending} valor={d ? formatarCentavos(d.valor_perdido_centavos) : null} tom="barro" icone={<Wallet className="size-4" aria-hidden />} />
      </div>
      <ListaMotivos titulo="Motivos dos problemas" vazio="Nenhum problema no período" carregando={q.isPending} motivos={d?.motivos} />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard rotulo="Pedidos cancelados" carregando={q.isPending} valor={d ? String(d.total_cancelados) : null} tom="barro" icone={<Ban className="size-4" aria-hidden />} detalhe={d ? `de ${d.total_pedidos} no período` : undefined} />
        <StatCard rotulo="Taxa de cancelamento" carregando={q.isPending} valor={d ? pct(d.taxa_cancelamento) : null} icone={<Percent className="size-4" aria-hidden />} />
        <StatCard rotulo="Valor cancelado" carregando={q.isPending} valor={d ? formatarCentavos(d.valor_cancelado_centavos) : null} tom="barro" icone={<Wallet className="size-4" aria-hidden />} />
      </div>
      <ListaMotivos titulo="Motivos dos cancelamentos" vazio="Nenhum cancelamento no período" carregando={q.isPending} motivos={d?.motivos_cancelamento} />
    </div>
  )
}
