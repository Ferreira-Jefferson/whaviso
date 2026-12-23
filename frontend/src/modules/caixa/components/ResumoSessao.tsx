// Resumo (relatorio) da sessao de caixa aberta: cartoes de totais, vendas por forma de
// pagamento e a lista de movimentos. So apresentacao; os numeros vem do relatorio do servidor.
import { Banknote, CreditCard, Clock, Receipt, TrendingDown, TrendingUp, Wallet } from 'lucide-react'
import { Badge, Card, MoneyText, StatCard, cn } from '@/shared/ui'
import { dataHoraPtBR, formatarCentavos } from '@/shared/format'
import type { CaixaRelatorioSaida, MovimentoSaida } from '@/shared/contracts/_generated/caixa'
import {
  DIRECAO_MOVIMENTO, FORMAS_PAGAMENTO, ROTULO_DIFERENCA, ROTULO_FORMA, ROTULO_TIPO_MOVIMENTO, textoFiado, tomDaDiferenca,
} from '../estados'
import type { TipoMovimentoCaixa } from '@/shared/contracts/_generated/caixa'

interface ResumoSessaoProps {
  relatorio: CaixaRelatorioSaida
}

const TOM_BADGE_MOVIMENTO: Record<TipoMovimentoCaixa, 'sucesso' | 'atencao' | 'marca' | 'neutro'> = {
  venda: 'sucesso',
  suprimento: 'marca',
  sangria: 'atencao',
  ajuste: 'neutro',
}

/**
 * Valor do movimento como entra na leitura da gaveta: sinal (+/-) e cor por direcao.
 * Entrada (venda/suprimento) = soma, em folha; saida (sangria) = subtrai, em barro.
 * Ajuste segue o sinal do proprio valor. So apresentacao; os totais vem do servidor.
 */
function valorAssinado(m: MovimentoSaida): { texto: string; classe: string } {
  const negativo = m.tipo === 'ajuste' ? m.valor_centavos < 0 : DIRECAO_MOVIMENTO[m.tipo] === 'saida'
  const sinal = negativo ? '-' : '+'
  return {
    texto: `${sinal} ${formatarCentavos(Math.abs(m.valor_centavos))}`,
    classe: negativo ? 'text-barro-texto' : 'text-folha-texto',
  }
}

export function ResumoSessao({ relatorio }: ResumoSessaoProps) {
  const { caixa, total_por_forma } = relatorio
  const fechado = caixa.status === 'fechado'
  // Movimentos mais recentes primeiro (apresentacao).
  const movimentos = [...relatorio.movimentos].sort(
    (a, b) => new Date(b.criado_em).getTime() - new Date(a.criado_em).getTime(),
  )

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <Badge tom={fechado ? 'neutro' : 'sucesso'}>{fechado ? 'Caixa fechado' : 'Caixa aberto'}</Badge>
        <span className="inline-flex items-center gap-1.5 text-sm text-tinta-2">
          <Clock className="size-3.5" strokeWidth={1.75} aria-hidden />
          {fechado && caixa.fechado_em
            ? `De ${dataHoraPtBR(caixa.aberto_em)} até ${dataHoraPtBR(caixa.fechado_em)}`
            : `Desde ${dataHoraPtBR(caixa.aberto_em)}`}
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          rotulo="Esperado em dinheiro"
          centavos={relatorio.saldo_esperado_dinheiro_centavos}
          detalhe="Saldo inicial + suprimentos + dinheiro de vendas, pedidos e fiado - sangrias"
          icone={<Wallet className="size-4" strokeWidth={1.75} aria-hidden />}
          tom="salvia"
          className="border-salvia/30 bg-salvia-claro/40 ring-1 ring-salvia/10"
        />
        <StatCard
          rotulo="Total recebido"
          centavos={relatorio.total_recebido_centavos}
          detalhe="Caixa, pedidos e fiado recebido"
          icone={<Receipt className="size-4" strokeWidth={1.75} aria-hidden />}
          tom="folha"
        />
        <StatCard
          rotulo="Suprimentos"
          centavos={relatorio.total_suprimentos_centavos}
          icone={<TrendingUp className="size-4" strokeWidth={1.75} aria-hidden />}
          tom="neutro"
        />
        <StatCard
          rotulo="Sangrias"
          centavos={relatorio.total_sangrias_centavos}
          icone={<TrendingDown className="size-4" strokeWidth={1.75} aria-hidden />}
          tom="ambar"
        />
      </div>

      {fechado && caixa.saldo_calculado_centavos != null && caixa.saldo_informado_centavos != null && (
        <ConferenciaFechamento
          esperado={caixa.saldo_calculado_centavos}
          contado={caixa.saldo_informado_centavos}
          diferenca={caixa.diferenca_centavos ?? 0}
          observacoes={caixa.observacoes}
        />
      )}

      <Card className="flex flex-col gap-3">
        <h3 className="font-display text-base font-semibold text-tinta">De onde veio</h3>
        <dl className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <Origem rotulo="Balcão" centavos={relatorio.por_origem.balcao} />
          <Origem rotulo="Salão" centavos={relatorio.por_origem.salao} />
          <Origem
            rotulo="Delivery e retirada"
            centavos={relatorio.por_origem.delivery}
            nota={`${relatorio.qtd_pedidos} pedido${relatorio.qtd_pedidos === 1 ? '' : 's'} pago${relatorio.qtd_pedidos === 1 ? '' : 's'}`}
          />
          <Origem rotulo="Fiado recebido" centavos={relatorio.por_origem.fiado_recebido} />
        </dl>
        <p className="text-xs text-tinta-2">
          {textoFiado(relatorio, formatarCentavos)}
        </p>
      </Card>

      {relatorio.sem_forma_informada.qtd > 0 && (
        <Card className="flex flex-col gap-1 border-ambar/40 bg-ambar/5">
          <h3 className="font-display text-base font-semibold text-tinta">
            Sem forma de pagamento informada: {relatorio.sem_forma_informada.qtd} ({formatarCentavos(relatorio.sem_forma_informada.total_centavos)})
          </h3>
          <p className="text-sm text-tinta-2">
            Não se sabe se {relatorio.sem_forma_informada.qtd === 1 ? 'este pedido foi pago' : 'estes pedidos foram pagos'}, então
            {relatorio.sem_forma_informada.qtd === 1 ? ' ele fica' : ' eles ficam'} fora do total recebido. Informe a forma de pagamento no pedido
            ou confirme o valor com o cliente.
          </p>
        </Card>
      )}

      <ComMotoboys relatorio={relatorio} />

      {fechado && <ProximoTurno relatorio={relatorio} />}

      <AvisoProblemas problemas={relatorio.pedidos_com_problema} />
      <AvisoProblemas problemas={relatorio.pedidos_cancelados} cancelados />
      <ADevolver aDevolver={relatorio.a_devolver} />
      <EntrouFechado antes={relatorio.antes_da_abertura} />

      <Card className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <CreditCard className="size-4 text-tinta-2" strokeWidth={1.75} aria-hidden />
          <h3 className="font-display text-base font-semibold text-tinta">Entrou por forma de pagamento</h3>
        </div>
        <dl className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {FORMAS_PAGAMENTO.map((forma) => {
            const zerado = total_por_forma[forma] === 0
            return (
              <div
                key={forma}
                className="flex items-center justify-between gap-2 rounded-input border border-linha bg-papel-2 px-3 py-2"
              >
                <dt className="text-sm text-tinta-2">{ROTULO_FORMA[forma]}</dt>
                <dd>
                  <MoneyText
                    centavos={total_por_forma[forma]}
                    className={cn('text-sm', zerado ? 'font-normal text-tinta-2' : 'font-medium text-tinta')}
                  />
                </dd>
              </div>
            )
          })}
        </dl>
      </Card>

      <Card className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <Banknote className="size-4 text-tinta-2" strokeWidth={1.75} aria-hidden />
          <h3 className="font-display text-base font-semibold text-tinta">Movimentos</h3>
          <Badge tom="neutro">{movimentos.length}</Badge>
        </div>

        {movimentos.length === 0 ? (
          <div className="rounded-input border border-dashed border-linha bg-papel-2 px-4 py-8 text-center">
            <p className="text-sm text-tinta-2">Nenhum movimento registrado ainda nesta sessão.</p>
            <p className="mt-1 text-xs text-tinta-2">Registre uma venda, sangria ou suprimento para começar.</p>
          </div>
        ) : (
          <ul className="flex flex-col divide-y divide-linha">
            {movimentos.map((m) => {
              const valor = valorAssinado(m)
              return (
                <li key={m.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="flex min-w-0 flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <Badge tom={TOM_BADGE_MOVIMENTO[m.tipo]}>{ROTULO_TIPO_MOVIMENTO[m.tipo]}</Badge>
                      {m.forma_pagamento && (
                        <span className="text-xs text-tinta-2">{ROTULO_FORMA[m.forma_pagamento]}</span>
                      )}
                    </div>
                    {m.motivo && <span className="truncate text-sm text-tinta-2">{m.motivo}</span>}
                    <span className="text-xs text-tinta-2">{dataHoraPtBR(m.criado_em)}</span>
                  </div>
                  <span className={cn('tabular shrink-0 text-sm font-semibold', valor.classe)}>{valor.texto}</span>
                </li>
              )
            })}
          </ul>
        )}
      </Card>
    </div>
  )
}

/** Pedidos com problema não entram no total recebido; a linha diz quantos são e quanto valem. */
/** Diz quanto já foi pago (online e sinal) nos pedidos com problema, ou que nada foi pago. */
function textoJaPago(p: CaixaRelatorioSaida['pedidos_com_problema']): string {
  const partes: string[] = []
  if (p.pago_online_centavos > 0) partes.push(`${formatarCentavos(p.pago_online_centavos)} pagos online`)
  if (p.sinal_pago_centavos > 0) partes.push(`${formatarCentavos(p.sinal_pago_centavos)} de sinal`)
  if (partes.length === 0) return 'Nada foi pago online nem como sinal.'
  return `Já pago: ${partes.join(' e ')}. Esse valor precisa ser devolvido ao cliente.`
}

export function AvisoProblemas({ problemas, cancelados = false }: { problemas: CaixaRelatorioSaida['pedidos_com_problema']; cancelados?: boolean }) {
  if (problemas.qtd === 0) return null
  const um = problemas.qtd === 1
  return (
    <Card className="flex flex-col gap-1 border-ambar/40 bg-ambar/5">
      <h3 className="font-display text-base font-semibold text-tinta">
        {cancelados ? 'Pedidos cancelados fora da conta' : 'Pedidos com problema fora da conta'}: {problemas.qtd} ({formatarCentavos(problemas.total_centavos)})
      </h3>
      <p className="text-sm text-tinta-2">
        {um ? 'Este pedido foi' : 'Estes pedidos foram'} {cancelados ? (um ? 'cancelado' : 'cancelados') : (um ? 'marcado como problema' : 'marcados como problema')} e não {um ? 'entra' : 'entram'} no
        total recebido nem nos pedidos pagos. Se o cliente pagou antes, o dinheiro precisa ser devolvido ou o pedido
        voltar a entregue.
      </p>
      <p className="text-sm font-medium text-tinta">{textoJaPago(problemas)}</p>
    </Card>
  )
}

/** Linha marcada: o que entrou com o caixa fechado e já está na conta deste caixa (tema 17). */
export function EntrouFechado({ antes }: { antes: CaixaRelatorioSaida['antes_da_abertura'] }) {
  if (!antes.incluido || antes.total_centavos <= 0) return null
  return (
    <Card className="flex flex-col gap-1">
      <h3 className="font-display text-base font-semibold text-tinta">Entrou com o caixa fechado: {formatarCentavos(antes.total_centavos)}</h3>
      <p className="text-sm text-tinta-2">
        {antes.qtd === 1 ? '1 pedido' : `${antes.qtd} pedidos`} desde o último fechamento. Esse valor já está nos totais deste caixa.
      </p>
    </Card>
  )
}

/** A devolver: Pix e sinal já recebidos de pedidos cancelados. O valor vem pronto da api. */
export function ADevolver({ aDevolver }: { aDevolver: CaixaRelatorioSaida['a_devolver'] }) {
  if (aDevolver.total_centavos <= 0) return null
  return (
    <Card className="flex flex-col gap-1 border-ambar/40 bg-ambar/5">
      <h3 className="font-display text-base font-semibold text-tinta">A devolver: {formatarCentavos(aDevolver.total_centavos)}</h3>
      <p className="text-sm text-tinta-2">
        {aDevolver.qtd === 1 ? 'Um pedido cancelado já tinha' : `${aDevolver.qtd} pedidos cancelados já tinham`} Pix ou sinal pago. Devolva esse valor ao cliente.
      </p>
    </Card>
  )
}

/** Dinheiro que está com motoboys: entregue e ainda não devolvido, e o que ainda está na rua (diego-r12-002). */
export function ComMotoboys({ relatorio }: { relatorio: CaixaRelatorioSaida }) {
  const m = relatorio.com_motoboys
  if (m.entregas_qtd === 0 && m.na_rua_corridas_qtd === 0 && m.na_rua_dinheiro_centavos === 0) return null
  return (
    <Card className="flex flex-col gap-2 border-ambar/40 bg-ambar/5">
      <h3 className="font-display text-base font-semibold text-tinta">Com motoboys</h3>
      <ul className="grid gap-1 text-sm text-tinta">
        {m.entregas_qtd > 0 && (
          <li>
            Dinheiro de {m.entregas_qtd} entrega{m.entregas_qtd === 1 ? '' : 's'} feita{m.entregas_qtd === 1 ? '' : 's'} por motoboy:{' '}
            {formatarCentavos(m.dinheiro_entregue_centavos)}. Já conta no esperado, mas só está na gaveta quando o motoboy devolve.
          </li>
        )}
        {(m.na_rua_corridas_qtd > 0 || m.na_rua_dinheiro_centavos > 0) && (
          <li>
            Ainda na rua: {m.na_rua_corridas_qtd} corrida{m.na_rua_corridas_qtd === 1 ? '' : 's'}, com{' '}
            {formatarCentavos(m.na_rua_dinheiro_centavos)} em dinheiro a receber (fora do esperado).
          </li>
        )}
      </ul>
    </Card>
  )
}

/** Passagem de turno: o que continua aberto quando o caixa fecha (joana-r12-005). */
export function ProximoTurno({ relatorio }: { relatorio: CaixaRelatorioSaida }) {
  const { pedidos_abertos: abertos, pedidos_problema_abertos: problema, fiado_em_aberto_qtd: qtdFiado, fiado_em_aberto_centavos: fiado } = relatorio
  const plural = (n: number, s: string, p: string) => `${n} ${n === 1 ? s : p}`
  return (
    <Card className="flex flex-col gap-2">
      <h3 className="font-display text-base font-semibold text-tinta">Fica para o próximo turno</h3>
      {abertos.qtd === 0 && problema.qtd === 0 && qtdFiado === 0 ? (
        <p className="text-sm text-tinta-2">Nenhum pedido aberto nem fiado em aberto.</p>
      ) : (
        <ul className="grid gap-1 text-sm text-tinta">
          <li>
            Pedidos ainda abertos: {abertos.qtd === 0 ? 'nenhum' : `${plural(abertos.qtd, 'pedido', 'pedidos')} (${formatarCentavos(abertos.total_centavos)})`}
          </li>
          {problema.qtd > 0 && (
            <li>
              {plural(problema.qtd, 'pedido com problema', 'pedidos com problema')} ({formatarCentavos(problema.total_centavos)})
              {problema.codigos.length > 0 && (
                <>
                  : {problema.codigos.join(', ')}
                  {problema.qtd > problema.codigos.length && ` e mais ${problema.qtd - problema.codigos.length}`}
                </>
              )}
            </li>
          )}
          <li>
            Fiado em aberto: {qtdFiado === 0 ? 'nenhum' : `${plural(qtdFiado, 'pedido', 'pedidos')} (${formatarCentavos(fiado)})`}
          </li>
        </ul>
      )}
    </Card>
  )
}

function Origem({ rotulo, centavos, nota }: { rotulo: string; centavos: number; nota?: string }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-input border border-linha bg-papel-2 px-3 py-2">
      <dt className="text-sm text-tinta-2">{rotulo}</dt>
      <dd>
        <MoneyText
          centavos={centavos}
          className={cn('text-sm', centavos === 0 ? 'font-normal text-tinta-2' : 'font-medium text-tinta')}
        />
      </dd>
      {nota && <span className="text-xs text-tinta-2">{nota}</span>}
    </div>
  )
}

const COR_DIFERENCA = { exato: 'text-folha-texto', sobra: 'text-ambar-texto', falta: 'text-barro-texto' } as const

/** Esperado x contado e a diferença. Só apresentação: o cálculo vem do servidor. */
function ConferenciaFechamento(props: {
  esperado: number
  contado: number
  diferenca: number
  observacoes: string | null
}) {
  const { esperado, contado, diferenca, observacoes } = props
  const tom = tomDaDiferenca(diferenca)
  return (
    <Card className="flex flex-col gap-3">
      <h3 className="font-display text-base font-semibold text-tinta">Conferência do caixa</h3>
      <dl className="grid gap-2 sm:grid-cols-3">
        <Origem rotulo="Esperado em dinheiro" centavos={esperado} />
        <Origem rotulo="Contado na gaveta" centavos={contado} />
        <div className="flex flex-col gap-0.5 rounded-input border border-linha bg-papel-2 px-3 py-2">
          <dt className="text-sm text-tinta-2">Diferença</dt>
          <dd className={cn('tabular text-sm font-semibold', COR_DIFERENCA[tom])}>
            {diferenca > 0 ? '+' : diferenca < 0 ? '-' : ''}
            {formatarCentavos(Math.abs(diferenca))}
          </dd>
          <span className="text-xs text-tinta-2">{ROTULO_DIFERENCA[tom]}</span>
        </div>
      </dl>
      {observacoes && <p className="text-sm text-tinta-2">Observações: {observacoes}</p>}
    </Card>
  )
}
