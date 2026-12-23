// Painel de crescimento da plataforma (operador Whaviso): MRR, base ativa, churn, inadimplencia e
// conversao. So agregados: nunca conteudo nem volume de uso de loja. Numeros do servidor
// (cache de 60 s); `calculado_em` mostra a idade do dado.
import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import {
  Banknote,
  BarChart3,
  ClipboardList,
  Clock,
  Filter,
  Hourglass,
  MessageSquareWarning,
  PauseCircle,
  PhoneOff,
  Timer,
  Receipt,
  ShoppingBag,
  Store,
  Target,
  TrendingDown,
  UserMinus,
  UserPlus,
  Wallet,
} from 'lucide-react'
import {
  Banner,
  Card,
  MoneyText,
  PageHeader,
  SegmentedControl,
  Skeleton,
  TableResponsive,
  cn,
  type ColunaTabela,
  AreaErroConsole,
  StatCard,
} from '@/shared/ui'
import { brl, formatarData, formatarDataHora, formatarHora } from '@/shared/format'
import type { PainelSerieMes } from '@/shared/contracts/_generated/plataforma_painel'
import { usePainelResumo, usePainelSaude, usePainelSerie } from '../api'
import { comConta, mesCurto, mesLongo, percentual, textoTrial } from '../formato'
import { GraficoSerie } from '../components/GraficoSerie'

const PERIODOS = [
  { value: '6', label: '6 meses' },
  { value: '12', label: '12 meses' },
  { value: '24', label: '24 meses' },
] as const

const COLUNAS: ReadonlyArray<ColunaTabela<PainelSerieMes>> = [
  { chave: 'mes', titulo: 'Mês', principal: true, render: (m) => <span className="font-medium">{mesLongo(m.mes)}</span> },
  { chave: 'mrr', titulo: 'MRR', alinhar: 'direita', render: (m) => <MoneyText centavos={m.mrr_centavos} /> },
  { chave: 'ativas', titulo: 'Assinaturas ativas', alinhar: 'direita', render: (m) => <span className="tabular">{m.assinaturas_ativas}</span> },
  { chave: 'novas', titulo: 'Novas contas', alinhar: 'direita', render: (m) => <span className="tabular">{m.novas_contas}</span> },
  { chave: 'cancel', titulo: 'Cancelamentos', alinhar: 'direita', render: (m) => <span className="tabular">{m.cancelamentos}</span> },
  { chave: 'churn', titulo: 'Churn', alinhar: 'direita', render: (m) => <span className="tabular">{percentual(m.churn_contas)}</span> },
  { chave: 'receita', titulo: 'Receita realizada', alinhar: 'direita', render: (m) => <MoneyText centavos={m.receita_realizada_centavos} /> },
]

const ETAPA_FALTANDO: Record<string, string> = {
  horario: 'horário',
  cardapio: 'cardápio',
  zona: 'zona de entrega',
  numero: 'número de WhatsApp',
}

interface ItemAtencao { chave: string; titulo: string; detalhe: string; contaId?: string }

function ListaAtencao({ id, titulo, icone, vazio, itens }: {
  /** Âncora do alerta no topo do console (`#alerta-<chave>`). */
  id: string
  titulo: string
  icone: ReactNode
  vazio: string
  itens: ItemAtencao[]
}) {
  return (
    <Card id={id} className="flex scroll-mt-32 flex-col gap-3">
      <h3 className="flex items-center gap-1.5 text-sm text-tinta-2">
        {icone}
        {titulo}
        <span className="tabular ml-auto font-semibold text-tinta">{itens.length}</span>
      </h3>
      {itens.length === 0 ? (
        <p className="text-sm text-tinta-2">{vazio}</p>
      ) : (
        <ul className="flex max-h-56 flex-col gap-2 overflow-y-auto text-sm">
          {itens.map((i) => (
            <li key={i.chave} className="flex flex-col">
              {i.contaId ? (
                <Link
                  to={`/plataforma/usuarios?conta=${i.contaId}`}
                  className="flex flex-col pointer-coarse:min-h-11 pointer-coarse:justify-center rounded-sm hover:underline focus-visible:outline-2"
                >
                  <span className="font-medium text-tinta">{i.titulo}</span>
                  <span className="text-xs text-tinta-2">{i.detalhe}</span>
                </Link>
              ) : (
                <>
                  <span className="font-medium text-tinta">{i.titulo}</span>
                  <span className="text-xs text-tinta-2">{i.detalhe}</span>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

export default function Painel() {
  const [meses, setMeses] = useState('12')
  const resumo = usePainelResumo()
  const serie = usePainelSerie(Number(meses))
  const saude = usePainelSaude()
  const r = resumo.data
  const carregou = saude.isSuccess

  // Vindo do banner do console (`#alerta-<chave>`): rola até o cartão quando a lista aparece.
  useEffect(() => {
    if (!carregou) return
    const alvo = window.location.hash.slice(1)
    if (alvo.startsWith('alerta-')) document.getElementById(alvo)?.scrollIntoView?.({ block: 'start' })
  }, [carregou])

  return (
    <div className="animate-rise">
      <PageHeader
        titulo="Crescimento"
        descricao={r ? `Base de clientes em ${mesLongo(r.mes)}.` : 'Base de clientes da Whaviso.'}
        acoes={
          r ? (
            <span
              className="inline-flex items-center gap-1.5 rounded-pill bg-papel-2 px-2.5 py-1 text-xs font-medium text-tinta-2"
              title={`Atualizado em ${formatarDataHora(r.calculado_em)}`}
            >
              <Clock className="size-3.5" aria-hidden />
              Atualizado às {formatarHora(r.calculado_em)}
            </span>
          ) : undefined
        }
      />

      {resumo.isError ? (
        <AreaErroConsole erro={resumo.error} aoTentarDeNovo={() => void resumo.refetch()} />
      ) : (
        <div className="flex flex-col gap-8">
          <section aria-labelledby="sec-atencao" className="flex flex-col gap-3">
            <h2 id="sec-atencao" className="text-lg text-salvia">Lojas que pedem atenção</h2>
            {saude.isError ? (
              <AreaErroConsole erro={saude.error} aoTentarDeNovo={() => void saude.refetch()} />
            ) : saude.isPending ? (
              <Skeleton className="h-28 w-full" />
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                <ListaAtencao
                  id="alerta-lojas_paradas"
                  titulo={`Lojas paradas (sem pedido há ${saude.data.dias_parada} dias)`}
                  icone={<PauseCircle className="size-4" aria-hidden />}
                  vazio="Nenhuma loja parada."
                  itens={saude.data.lojas_paradas.map((l) => ({
                    chave: l.loja_id,
                    titulo: l.loja_nome,
                    detalhe: `${l.conta_nome} · ${l.ultimo_pedido_em ? `último pedido em ${formatarData(l.ultimo_pedido_em)}` : 'nunca recebeu pedido'}`,
                  }))}
                />
                <ListaAtencao
                  id="alerta-inadimplentes"
                  titulo="Contas inadimplentes"
                  icone={<Hourglass className="size-4" aria-hidden />}
                  vazio="Nenhuma conta com fatura atrasada."
                  itens={saude.data.inadimplentes.map((c) => ({
                    chave: c.conta_id,
                    titulo: c.conta_nome,
                    detalhe: `${brl(c.valor_centavos)} em ${c.faturas} ${c.faturas === 1 ? 'fatura' : 'faturas'} · vencida desde ${formatarData(`${c.vencida_desde}T12:00:00-03:00`)}`,
                  }))}
                />
                <ListaAtencao
                  id="alerta-falhas_envio"
                  titulo="Falhas de envio (7 dias)"
                  icone={<MessageSquareWarning className="size-4" aria-hidden />}
                  vazio="Nenhuma falha de envio."
                  itens={saude.data.falhas_envio.map((l) => ({
                    chave: l.loja_id,
                    titulo: l.loja_nome,
                    detalhe: `${l.conta_nome} · ${l.falhas_envio_7d} ${l.falhas_envio_7d === 1 ? 'falha' : 'falhas'}`,
                  }))}
                />
                <ListaAtencao
                  id="alerta-cadastro_incompleto"
                  titulo="Cadastro incompleto"
                  icone={<ClipboardList className="size-4" aria-hidden />}
                  vazio="Nenhuma loja com cadastro incompleto."
                  itens={saude.data.cadastro_incompleto.map((l) => ({
                    chave: l.loja_id,
                    contaId: l.conta_id,
                    titulo: l.loja_nome,
                    detalhe: `${comConta(l.conta_nome, l.loja_nome)}falta ${l.faltando.map((f) => ETAPA_FALTANDO[f] ?? f).join(', ')}`,
                  }))}
                />
                <ListaAtencao
                  id="alerta-numeros_com_problema"
                  titulo="Número de WhatsApp pausado"
                  icone={<PhoneOff className="size-4" aria-hidden />}
                  vazio="Nenhum número com problema."
                  itens={saude.data.numeros_com_problema.map((n) => ({
                    chave: n.loja_id,
                    contaId: n.conta_id,
                    titulo: n.loja_nome,
                    detalhe: `${comConta(n.conta_nome, n.loja_nome)}${n.estado.rotulo.toLowerCase()}`,
                  }))}
                />
                <ListaAtencao
                  id="alerta-trials_vencendo"
                  titulo={`Trial perto de vencer (${saude.data.dias_trial_vencendo} dias ou menos)`}
                  icone={<Timer className="size-4" aria-hidden />}
                  vazio="Nenhum trial perto de vencer."
                  itens={saude.data.trials_vencendo.map((t) => ({
                    chave: t.conta_id,
                    contaId: t.conta_id,
                    titulo: t.conta_nome,
                    detalhe: textoTrial(t.trial_ate),
                  }))}
                />
              </div>
            )}
          </section>

          <section aria-labelledby="sec-indicadores" className="flex flex-col gap-3">
            <h2 id="sec-indicadores" className="text-lg text-salvia">Indicadores do mês</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard iconeEmChip rotulo="MRR" tom="salvia" destaque icone={<Wallet className="size-4" aria-hidden />} carregando={resumo.isPending} valor={r && brl(r.mrr_centavos)} detalhe="Assinaturas ativas (trial e suspensas ficam de fora)" />
              <StatCard iconeEmChip rotulo="Ticket médio (ARPA)" icone={<Receipt className="size-4" aria-hidden />} carregando={resumo.isPending} valor={r && (r.arpa_centavos === null ? 'Sem base' : brl(r.arpa_centavos))} detalhe="MRR por conta ativa" />
              <StatCard iconeEmChip rotulo="Lojas ativas" tom="folha" icone={<Store className="size-4" aria-hidden />} carregando={resumo.isPending} valor={r?.lojas_ativas} detalhe={r ? 'Cadastradas e não suspensas' : undefined} />
              <StatCard iconeEmChip
                rotulo="Pedidos hoje"
                icone={<ShoppingBag className="size-4" aria-hidden />}
                carregando={resumo.isPending}
                valor={r?.pedidos.hoje}
                detalhe={r ? `${r.pedidos.ultimos_7_dias} nos últimos 7 dias` : undefined}
              />
              <StatCard iconeEmChip rotulo="Novas contas no mês" icone={<UserPlus className="size-4" aria-hidden />} carregando={resumo.isPending} valor={r?.novas_contas_mes} />
              <StatCard iconeEmChip rotulo="Churn de contas" tom="ambar" icone={<UserMinus className="size-4" aria-hidden />} carregando={resumo.isPending} valor={r && percentual(r.churn_contas)} detalhe="Cancelamentos do mês sobre a base inicial" />
              <StatCard iconeEmChip rotulo="Churn de MRR" tom="ambar" icone={<TrendingDown className="size-4" aria-hidden />} carregando={resumo.isPending} valor={r && percentual(r.churn_mrr)} detalhe="Mesma conta, em valor" />
              <StatCard iconeEmChip rotulo="Conversão do funil" icone={<Filter className="size-4" aria-hidden />} carregando={resumo.isPending} valor={r && percentual(r.conversao_funil)} detalhe="Prospectos do mês que viraram clientes" />
              <StatCard iconeEmChip rotulo="Conversão do trial" icone={<Target className="size-4" aria-hidden />} carregando={resumo.isPending} valor={r && percentual(r.conversao_trial)} detalhe="Trials do mês que começaram a pagar" />
            </div>
          </section>

          <section aria-labelledby="sec-receita" className="flex flex-col gap-3">
            <h2 id="sec-receita" className="text-lg text-salvia">Receita e inadimplência</h2>
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
              <StatCard iconeEmChip rotulo="Receita realizada no mês" tom="folha" icone={<Banknote className="size-4" aria-hidden />} carregando={resumo.isPending} valor={r && brl(r.receita_realizada_centavos)} detalhe="Faturas baixadas como pagas no mês" />
              <StatCard iconeEmChip
                rotulo="Inadimplência"
                tom={r && r.inadimplencia.valor_centavos > 0 ? 'barro' : 'neutro'}
                icone={<Hourglass className="size-4" aria-hidden />}
                carregando={resumo.isPending}
                valor={r && brl(r.inadimplencia.valor_centavos)}
                detalhe={r ? `${r.inadimplencia.contas} ${r.inadimplencia.contas === 1 ? 'conta' : 'contas'} com fatura atrasada` : undefined}
              />
              <Card className="flex flex-col gap-3">
                <h3 className="text-sm text-tinta-2">Assinaturas por situação</h3>
                {resumo.isPending || !r ? (
                  <Skeleton className="h-20 w-full" />
                ) : (
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm">
                    {(
                      [
                        ['Ativas', r.assinaturas.ativa, 'bg-folha'],
                        ['Em trial', r.assinaturas.trial, 'bg-salvia'],
                        ['Suspensas', r.assinaturas.suspensa, 'bg-ambar'],
                        ['Canceladas', r.assinaturas.cancelada, 'bg-cinza-expirado'],
                      ] as const
                    ).map(([rotulo, n, ponto]) => (
                      <div key={rotulo} className="flex items-baseline justify-between gap-2">
                        <dt className="flex items-center gap-1.5 text-tinta-2">
                          <span className={cn('size-2 flex-none rounded-full', ponto)} aria-hidden />
                          {rotulo}
                        </dt>
                        <dd className="tabular font-semibold text-tinta">{n}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </Card>
            </div>
          </section>

          <section aria-labelledby="sec-serie" className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="sec-serie" className="flex items-center gap-2 text-lg text-salvia">
                <BarChart3 className="size-5 text-tinta-2" aria-hidden />
                Evolução mensal
              </h2>
              <SegmentedControl ariaLabel="Período da série" value={meses} onChange={setMeses} options={PERIODOS} />
            </div>

            {serie.isError && <AreaErroConsole erro={serie.error} aoTentarDeNovo={() => void serie.refetch()} />}
            {serie.isPending && <Skeleton className="h-56 w-full" />}
            {serie.data && (
              <>
                {serie.data.mrr_aproximado && (
                  <Banner tom="info">
                    O MRR dos meses anteriores usa o valor atual de cada assinatura (ainda não há histórico de
                    reajuste), então é uma aproximação.
                  </Banner>
                )}
                <Card>
                  <div className="mb-4 flex items-baseline justify-between gap-3">
                    <h3 className="text-sm text-tinta-2">MRR por mês</h3>
                    {(() => {
                      const atual = serie.data.meses[serie.data.meses.length - 1]
                      return atual ? (
                        <span className="text-xs text-tinta-2">
                          Atual <span className="tabular text-salvia">{brl(atual.mrr_centavos)}</span>
                        </span>
                      ) : null
                    })()}
                  </div>
                  <GraficoSerie
                    pontos={serie.data.meses.map((m) => ({
                      rotulo: mesCurto(m.mes),
                      valor: m.mrr_centavos,
                      descricao: `${mesLongo(m.mes)}: MRR de ${brl(m.mrr_centavos)}`,
                    }))}
                  />
                </Card>
                <TableResponsive
                  colunas={COLUNAS}
                  linhas={[...serie.data.meses].reverse()}
                  chaveLinha={(m) => m.mes}
                  legenda="Série mensal de crescimento"
                />
              </>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
