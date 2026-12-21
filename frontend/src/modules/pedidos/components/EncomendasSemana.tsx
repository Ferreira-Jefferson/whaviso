import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { PedidoCard } from '@/shared/contracts/_generated/pedidos'
import { diaSaoPaulo, formatarCentavos, formatarHora, rotuloCliente } from '@/shared/format'
import { Button, EmptyState, ErrorState, Skeleton } from '@/shared/ui'
import { useEncomendas } from '../api'
import { semanaDe, somarDias, textoSinalDoCard } from '../estados'

const NOMES = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'] as const

interface Props {
  aoAbrirDetalhe: (card: PedidoCard) => void
}

/** Encomendas da semana, uma coluna por dia, ordenadas pela hora de entrega. */
export function EncomendasSemana({ aoAbrirDetalhe }: Props) {
  const [ancora, setAncora] = useState(() => diaSaoPaulo(new Date().toISOString()))
  const { de, ate } = semanaDe(ancora)
  const consulta = useEncomendas(de, ate)

  const porDia = new Map<string, PedidoCard[]>()
  for (const c of consulta.data?.itens ?? []) {
    if (!c.agendado_para) continue
    const dia = diaSaoPaulo(c.agendado_para)
    porDia.set(dia, [...(porDia.get(dia) ?? []), c])
  }

  return (
    <section aria-label="Encomendas da semana" className="mt-4">
      <div className="mb-3 flex items-center gap-2">
        <Button variante="secondary" aria-label="Semana anterior" onClick={() => setAncora(somarDias(de, -7))}>
          <ChevronLeft className="size-4" aria-hidden />
        </Button>
        <p className="flex-1 text-center text-sm font-bold">
          {rotuloDia(de)} a {rotuloDia(ate)}
        </p>
        <Button variante="secondary" aria-label="Próxima semana" onClick={() => setAncora(somarDias(de, 7))}>
          <ChevronRight className="size-4" aria-hidden />
        </Button>
      </div>

      {consulta.isPending && <Skeleton className="h-40 w-full" />}
      {consulta.isError && <ErrorState aoTentarDeNovo={() => void consulta.refetch()} />}
      {consulta.isSuccess && consulta.data.itens.length === 0 && (
        <EmptyState titulo="Nenhuma encomenda nesta semana" descricao="Pedidos com data de entrega aparecem aqui." />
      )}

      {consulta.isSuccess && consulta.data.itens.length > 0 && (
        <div className="grid gap-3 md:grid-cols-7">
          {NOMES.map((nome, i) => {
            const dia = somarDias(de, i)
            const cards = porDia.get(dia) ?? []
            return (
              <div key={dia} className="rounded-card border border-linha bg-cartao p-2.5">
                <h3 className="mb-2 text-xs font-bold uppercase tracking-[0.06em] text-tinta-2">
                  {nome} <span className="font-normal">{rotuloDia(dia)}</span>
                </h3>
                {cards.length === 0 && <p className="text-xs text-tinta-2">Sem encomendas.</p>}
                <ul className="grid gap-2">
                  {cards.map((c) => (
                    <li key={c.id}>
                      <button
                        type="button"
                        onClick={() => aoAbrirDetalhe(c)}
                        className="w-full rounded-input border border-linha p-2 text-left text-[13px] hover:border-salvia focus-visible:outline-2 focus-visible:outline-salvia"
                      >
                        <b className="tabular-nums">{c.agendado_para ? formatarHora(c.agendado_para) : ''}</b> · {c.codigo}
                        <span className="block text-tinta-2">{rotuloCliente(c.cliente_nome)}</span>
                        <span className="block tabular-nums">{formatarCentavos(c.total_centavos)}</span>
                        <span className="block text-tinta-2">
                          {c.sinal_centavos > 0
                            ? textoSinalDoCard(c.total_centavos, c.sinal_centavos, c.falta_receber_centavos, c.status, formatarCentavos, c.forma_pagamento ?? null)
                            : 'Sem sinal'}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}

/** "AAAA-MM-DD" -> "dd/MM". */
const rotuloDia = (dia: string): string => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`
