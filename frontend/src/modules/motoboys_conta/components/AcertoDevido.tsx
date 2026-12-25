// "Quanto devo a cada motoboy": o acerto do período somado nas lojas da conta. Só leitura; para
// pagar ou ajustar, o dono segue para Contas a pagar. Este módulo nunca importa outro módulo.
import { useState } from 'react'
import { ApiError } from '@/shared/api_client'
import { formatarCentavos } from '@/shared/format'
import { Badge, Card, LinkTexto, SegmentedControl, Skeleton } from '@/shared/ui'
import { useTenant } from '@/shared/tenant'
import { useAcertoDevido } from '../api'

type Periodo = 'hoje' | 'mes'

/** 'YYYY-MM-DD' de hoje em America/Sao_Paulo (data de negócio). */
function hojeSaoPaulo(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date())
}

/** Dia seguinte a `dia` ('YYYY-MM-DD'). */
function diaSeguinte(dia: string): string {
  const t = new Date(`${dia}T12:00:00Z`)
  t.setUTCDate(t.getUTCDate() + 1)
  return t.toISOString().slice(0, 10)
}

export function AcertoDevido() {
  const [periodo, setPeriodo] = useState<Periodo>('hoje')
  // Com mais de uma loja, todo valor diz de qual loja é, mesmo quando só uma deve.
  const variasLojas = useTenant().lojas.length > 1
  const hoje = hojeSaoPaulo()
  const de = periodo === 'hoje' ? hoje : `${hoje.slice(0, 7)}-01`
  // A entrega concluída depois de um acerto pago cai no dia seguinte ao fim do pago. Por isso a consulta
  // vai sempre até amanhã. A api não conta dia futuro como dia trabalhado (o fixo por mês não ganha um
  // mês a mais na virada), então o limite não precisa mais depender do mês.
  const ate = diaSeguinte(hoje)
  const acerto = useAcertoDevido(de, ate)

  // Sem permissão de contas a pagar: o bloco some, o resto da tela segue valendo.
  if (acerto.error instanceof ApiError && acerto.error.status === 403) return null

  return (
    <section aria-labelledby="titulo-acerto" className="mb-6 flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="titulo-acerto" className="text-lg font-semibold text-tinta">Quanto você deve aos motoboys{variasLojas && ', somando as lojas'}</h2>
        <SegmentedControl<Periodo>
          ariaLabel="Período do acerto"
          value={periodo}
          onChange={setPeriodo}
          options={[
            { value: 'hoje', label: 'Hoje' },
            { value: 'mes', label: 'Este mês' },
          ]}
        />
      </div>

      {acerto.isPending && <Skeleton className="h-20 w-full" />}
      {acerto.isError && (
        <p className="text-sm text-tinta-2">Não foi possível calcular o acerto agora. Tente de novo em instantes.</p>
      )}
      {acerto.isSuccess && acerto.data.motoboys.length === 0 && (
        <p className="text-sm text-tinta-2">
          {periodo === 'hoje' ? 'Nenhuma entrega feita hoje.' : 'Nenhuma entrega feita neste mês.'}
        </p>
      )}
      {acerto.isSuccess && acerto.data.motoboys.length > 0 && (
        <Card className="flex flex-col gap-3">
          <ul className="flex flex-col divide-y divide-linha">
            {acerto.data.motoboys.map((m) => (
              <li key={m.motoboy_conta_id} className="flex flex-col gap-1 py-2 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center gap-x-2">
                  <span className="min-w-0 grow basis-40 wrap-anywhere font-medium text-tinta">{m.motoboy_nome}</span>
                  <span className="text-xs text-tinta-2">
                    {m.qtd_entregas_a_pagar} {m.qtd_entregas_a_pagar === 1 ? 'entrega a pagar' : 'entregas a pagar'}
                    {m.qtd_entregas > m.qtd_entregas_a_pagar && ` (${m.qtd_entregas - m.qtd_entregas_a_pagar} já paga${m.qtd_entregas - m.qtd_entregas_a_pagar === 1 ? '' : 's'})`}
                  </span>
                  <span className="tabular ml-auto font-semibold text-tinta">{formatarCentavos(m.a_pagar_centavos)}</span>
                </div>
                {m.entregas_sem_taxa > 0 && (
                  <p className="text-xs text-tinta-2">
                    {m.entregas_sem_taxa === 1
                      ? '1 dessas entregas não tem taxa'
                      : `${m.entregas_sem_taxa} dessas entregas não têm taxa`}
                    : foi fora da área ou a zona está sem valor para o motoboy, então vale R$ 0,00. Para pagar,
                    cadastre a taxa da zona ou lance um ajuste em Contas a pagar.
                  </p>
                )}
                {m.pedidos_com_problema > 0 && (
                  <p className="text-xs text-tinta-2">
                    {m.pedidos_com_problema === 1
                      ? '1 pedido com problema ficou fora da conta'
                      : `${m.pedidos_com_problema} pedidos com problema ficaram fora da conta`}
                    : o motoboy só recebe por entrega concluída. Se ele foi até o cliente, lance um ajuste em
                    Contas a pagar.
                  </p>
                )}
                {(variasLojas || m.lojas.length > 1) && (
                  <ul className="flex flex-col gap-0.5 text-xs text-tinta-2">
                    {m.lojas.map((l) => (
                      <li key={l.motoboy_id} className="flex items-center gap-2">
                        <span className="min-w-0 flex-1 wrap-anywhere">
                          {l.loja_nome}
                          {l.fixo_centavos > 0 && ` (fixo do período: ${formatarCentavos(l.fixo_centavos)})`}
                        </span>
                        {l.pago && <Badge tom="sucesso">Pago</Badge>}
                        <span className="tabular">{formatarCentavos(l.a_pagar_centavos)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
          <p className="text-xs text-tinta-2">
            Regra da conta: o motoboy recebe pela taxa da zona de cada entrega concluída, mais a diária ou o fixo
            combinado em cada loja. Pedido que deu problema
            depois de entregue conta. Pedido com problema que o motoboy não chegou a entregar não conta. Entrega
            fora da área vale R$ 0,00. O que já foi pago em um acerto não aparece como a pagar.
          </p>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-linha pt-3">
            <span className="text-sm text-tinta">
              Total a pagar: <strong className="tabular">{formatarCentavos(acerto.data.a_pagar_centavos)}</strong>
            </span>
            <LinkTexto para="/contas-a-pagar" className="text-sm">
              Pagar ou ajustar em Contas a pagar
            </LinkTexto>
          </div>
        </Card>
      )}
    </section>
  )
}
