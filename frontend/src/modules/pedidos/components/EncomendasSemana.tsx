import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { PedidoCard } from '@/shared/contracts/_generated/pedidos'
import { diaSaoPaulo, formatarHora, rotuloCliente } from '@/shared/format'
import { BotaoIcone, Card, CartaoClicavel, EmptyState, ErrorState, Skeleton } from '@/shared/ui'
import { useEncomendas } from '../api'
import { semanaDe, somarDias, textoSinalDoCard, centavosSemQuebra } from '../estados'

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
    <section aria-label="Encomendas da semana" className="@container mt-4">
      <div className="mb-3 flex items-center gap-2">
        <BotaoIcone variante="borda" rotulo="Semana anterior" onClick={() => setAncora(somarDias(de, -7))}>
          <ChevronLeft className="size-4" aria-hidden />
        </BotaoIcone>
        <p className="flex-1 text-center text-sm font-bold">
          {rotuloDia(de)} a {rotuloDia(ate)}
        </p>
        <BotaoIcone variante="borda" rotulo="Próxima semana" onClick={() => setAncora(somarDias(de, 7))}>
          <ChevronRight className="size-4" aria-hidden />
        </BotaoIcone>
      </div>

      {consulta.isPending && <Skeleton className="h-40 w-full" />}
      {consulta.isError && <ErrorState aoTentarDeNovo={() => void consulta.refetch()} />}
      {consulta.isSuccess && consulta.data.itens.length === 0 && (
        <EmptyState titulo="Nenhuma encomenda nesta semana" descricao="Pedidos com data de entrega aparecem aqui." />
      )}

      {consulta.isSuccess && consulta.data.itens.length > 0 && (
        // A medida é a largura do bloco, não a da tela (há menu lateral): 7 dias lado a lado só quando cabem.
        <div className="grid items-start gap-3 @md:grid-cols-2 @2xl:grid-cols-3 @5xl:grid-cols-7 @5xl:items-stretch">
          {NOMES.map((nome, i) => {
            const dia = somarDias(de, i)
            const cards = porDia.get(dia) ?? []
            return (
              <Card key={dia} className="p-2.5">
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-tinta-2">
                  {nome} <span className="font-normal">{rotuloDia(dia)}</span>
                </h3>
                {cards.length === 0 && <p className="text-xs text-tinta-2">Sem encomendas.</p>}
                <ul className="grid gap-2">
                  {cards.map((c) => (
                    <li key={c.id}>
                      <CartaoClicavel denso onClick={() => aoAbrirDetalhe(c)} className="p-2 text-miudo">
                        <span className="min-w-0 flex-1">
                          <b className="tabular-nums">{c.agendado_para ? formatarHora(c.agendado_para) : ''}</b> · <span className="whitespace-nowrap">{c.codigo}</span>
                          <span className="block text-tinta-2">{rotuloCliente(c.cliente_nome)}</span>
                          <span className="block tabular-nums">{centavosSemQuebra(c.total_centavos)}</span>
                          <span className="block text-tinta-2">
                            {c.sinal_centavos > 0
                              ? textoSinalDoCard(c.total_centavos, c.sinal_centavos, c.falta_receber_centavos, c.status, centavosSemQuebra, c.forma_pagamento ?? null)
                              : 'Sem sinal'}
                          </span>
                        </span>
                      </CartaoClicavel>
                    </li>
                  ))}
                </ul>
              </Card>
            )
          })}
        </div>
      )}
    </section>
  )
}

/** "AAAA-MM-DD" -> "dd/MM". */
const rotuloDia = (dia: string): string => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`
