// Aba "A pagar": lista de lancamentos com filtro por status e tipo de credor, botao de novo
// lancamento e acao "marcar como pago". O valor enviado ao pagar e o que o usuario viu; o servidor
// recusa (409 total_divergente) se mudou desde entao. Dinheiro em centavos.
import { useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, Clock, HandCoins, Plus } from 'lucide-react'
import { ApiError } from '@/shared/api_client'
import { formatarCentavos } from '@/shared/format'
import {
  Badge,
  Button,
  Card,
  cn,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  SegmentedControl,
  Skeleton,
  StatCard,
  useToast,
} from '@/shared/ui'
import type { CredorTipo, StatusContaPagar } from '@/shared/contracts/_generated/enums'
import { useCaixaAberto, usePagarConta, usePararRepeticao, useContas, type Conta } from '../api'
import { dataBr, ROTULO_CREDOR } from '../estados'
import { NovaContaDialog } from './NovaContaDialog'

type FiltroStatus = 'todos' | StatusContaPagar
type FiltroCredor = 'todos' | CredorTipo

export function PainelContas() {
  const [status, setStatus] = useState<FiltroStatus>('a_pagar')
  const [credor, setCredor] = useState<FiltroCredor>('todos')
  const [criando, setCriando] = useState(false)
  const [pagando, setPagando] = useState<Conta | null>(null)
  const [erroPagar, setErroPagar] = useState<string | null>(null)
  const [parandoConta, setParandoConta] = useState<Conta | null>(null)

  const contas = useContas({
    status: status === 'todos' ? undefined : status,
    credorTipo: credor === 'todos' ? undefined : credor,
  })
  // Em "A pagar" a conta fixa já paga não aparece na lista, e é nela que mora o aviso da próxima.
  // Busca as pagas à parte (mesma chave do filtro "Pagos": o cache é um só) para avisar aqui também.
  const pagas = useContas({ status: 'pago', credorTipo: credor === 'todos' ? undefined : credor }, status === 'a_pagar')
  const fixasAguardando = useMemo(
    () =>
      status !== 'a_pagar'
        ? []
        : (pagas.data?.itens ?? []).filter(
            (c) => c.status === 'pago' && c.repete && c.proxima_vencimento && c.proxima_aparece_em,
          ),
    [status, pagas.data],
  )
  const pagar = usePagarConta()
  const [saiuDoCaixa, setSaiuDoCaixa] = useState(false)
  const caixaAberto = useCaixaAberto(pagando != null)
  const temCaixaAberto = caixaAberto.data === true
  const parar = usePararRepeticao()
  const { mostrarToast } = useToast()
  const itens = useMemo(() => contas.data?.itens ?? [], [contas.data])
  const vazio = contas.isSuccess && itens.length === 0

  const resumo = useMemo(() => {
    const aPagar = itens.filter((c) => c.status === 'a_pagar')
    return {
      aPagarCentavos: aPagar.reduce((s, c) => s + c.valor_centavos, 0),
      aPagarQtd: aPagar.length,
      vencidoCentavos: aPagar.filter((c) => c.vencida).reduce((s, c) => s + c.valor_centavos, 0),
      vencidoQtd: aPagar.filter((c) => c.vencida).length,
      pagoCentavos: itens.filter((c) => c.status === 'pago').reduce((s, c) => s + c.valor_centavos, 0),
      pagoQtd: itens.length - aPagar.length,
    }
  }, [itens])

  function confirmarPagamento() {
    if (!pagando) return
    setErroPagar(null)
    pagar.mutate(
      { id: pagando.id, valorCentavos: pagando.valor_centavos, saiuDoCaixa: temCaixaAberto && saiuDoCaixa },
      {
        onSuccess: () => {
          mostrarToast('Pagamento registrado.', { tom: 'sucesso' })
          setPagando(null)
        },
        onError: (e) => {
          // 409 total_divergente: o valor mudou desde que o usuario viu; a lista recarrega com o novo.
          setErroPagar(e instanceof ApiError ? e.message : 'Não foi possível registrar o pagamento.')
          void contas.refetch()
        },
      },
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <SegmentedControl
            ariaLabel="Filtrar por status"
            value={status}
            onChange={(v) => setStatus(v as FiltroStatus)}
            options={[
              { value: 'a_pagar', label: 'A pagar' },
              { value: 'pago', label: 'Pagos' },
              { value: 'todos', label: 'Todos' },
            ]}
          />
          <SegmentedControl
            ariaLabel="Filtrar por credor"
            value={credor}
            onChange={(v) => setCredor(v as FiltroCredor)}
            options={[
              { value: 'todos', label: 'Todos' },
              { value: 'fornecedor', label: 'Fornecedores' },
              { value: 'pessoa', label: 'Pessoas' },
            ]}
          />
        </div>
        <Button onClick={() => setCriando(true)} className="max-sm:w-full">
          <Plus className="size-4" aria-hidden />
          Novo lançamento
        </Button>
      </div>

      {contas.isPending && (
        <div aria-busy="true" aria-label="Carregando contas" className="flex flex-col gap-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-20 w-full" />
          ))}
        </div>
      )}
      {contas.isError && <ErrorState aoTentarDeNovo={() => void contas.refetch()} />}

      {vazio && (
        <EmptyState
          icone={<HandCoins className="size-7" aria-hidden />}
          titulo="Nenhuma conta neste filtro"
          descricao="Lance o que a loja tem a pagar a fornecedores e pessoas."
          acao={
            <Button onClick={() => setCriando(true)}>
              <Plus className="size-4" aria-hidden />
              Novo lançamento
            </Button>
          }
        />
      )}

      {fixasAguardando.length > 0 && (
        <Card className="flex flex-col gap-1 bg-papel-2" role="note" aria-label="Contas fixas que ainda vão entrar">
          <span className="text-sm font-medium text-tinta">Contas fixas que ainda vão entrar na lista</span>
          <ul className="flex flex-col gap-0.5 text-sm text-tinta-2">
            {fixasAguardando.map((c) => (
              <li key={c.id}>
                <b>{c.credor_nome}</b> ({c.descricao}): a próxima, de {dataBr(c.proxima_vencimento!)}, entra em{' '}
                {dataBr(c.proxima_aparece_em!)} ({c.repete === 'quinzenal' ? '15' : '30'} dias antes do vencimento).
              </li>
            ))}
          </ul>
        </Card>
      )}

      {contas.isSuccess && itens.length > 0 && (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <StatCard
              rotulo="A pagar"
              centavos={resumo.aPagarCentavos}
              detalhe={`${resumo.aPagarQtd} ${resumo.aPagarQtd === 1 ? 'conta' : 'contas'}`}
              icone={<Clock className="size-4" aria-hidden />}
              tom="ambar"
            />
            {resumo.vencidoQtd > 0 && (
              <StatCard
                rotulo="Vencido"
                centavos={resumo.vencidoCentavos}
                detalhe={`${resumo.vencidoQtd} ${resumo.vencidoQtd === 1 ? 'conta atrasada' : 'contas atrasadas'}`}
                icone={<AlertTriangle className="size-4" aria-hidden />}
                tom="ambar"
              />
            )}
            <StatCard
              rotulo="Pago"
              centavos={resumo.pagoCentavos}
              detalhe={`${resumo.pagoQtd} ${resumo.pagoQtd === 1 ? 'conta' : 'contas'}`}
              icone={<CheckCircle2 className="size-4" aria-hidden />}
              tom="folha"
            />
          </div>
          <ul className="flex flex-col gap-3">
            {itens.map((c) => (
              <li key={c.id}>
                <LinhaConta
                  conta={c}
                  aoPararRepeticao={() => setParandoConta(c)}
                  parando={parar.isPending && parandoConta?.id === c.id}
                  aoPagar={() => {
                    setErroPagar(null)
                    setSaiuDoCaixa(false)
                    setPagando(c)
                  }}
                />
              </li>
            ))}
          </ul>
        </>
      )}

      <NovaContaDialog aberto={criando} aoFechar={() => setCriando(false)} />

      <ConfirmDialog
        aberto={parandoConta != null}
        titulo="Parar de repetir esta conta?"
        textoConfirmar="Parar de repetir"
        carregando={parar.isPending}
        onConfirmar={() => {
          if (!parandoConta) return
          parar.mutate(
            { id: parandoConta.id },
            {
              onSuccess: () => {
                setParandoConta(null)
                mostrarToast('Esta conta não repete mais. As próximas não serão criadas.', { tom: 'sucesso' })
              },
              onError: (e) => {
                setParandoConta(null)
                mostrarToast(e instanceof ApiError ? e.message : 'Não foi possível parar a repetição.', { tom: 'erro' })
              },
            },
          )
        }}
        onCancelar={() => setParandoConta(null)}
      >
        {parandoConta && (
          <span>
            {parandoConta.descricao} deixa de ser lançada todo mês. As contas que já estão na lista continuam. Para
            voltar a repetir, será preciso lançar a conta de novo.
          </span>
        )}
      </ConfirmDialog>

      <ConfirmDialog
        aberto={pagando != null}
        titulo="Marcar como pago?"
        textoConfirmar="Confirmar pagamento"
        carregando={pagar.isPending}
        onConfirmar={confirmarPagamento}
        onCancelar={() => setPagando(null)}
      >
        {pagando && (
          <span className="flex flex-col gap-2">
            <span>
              {pagando.credor_nome} recebe <strong className="tabular">{formatarCentavos(pagando.valor_centavos)}</strong> por{' '}
              {pagando.descricao}. Depois de pago, o lançamento não aceita mais edição.
            </span>
            {temCaixaAberto ? (
              <label className="flex items-start gap-2 text-sm text-tinta">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={saiuDoCaixa}
                  onChange={(e) => setSaiuDoCaixa(e.target.checked)}
                />
                <span>
                  Saiu do caixa
                  <span className="block text-xs text-tinta-2">
                    O sistema grava a saída no caixa aberto. Não lance a sangria à parte.
                  </span>
                </span>
              </label>
            ) : (
              <span className="text-xs text-tinta-2">
                O caixa está fechado. Para pagar com o dinheiro do caixa, abra o caixa antes. Pagar assim não mexe no caixa.
              </span>
            )}
            {erroPagar && (
              <span role="alert" className="text-barro">
                {erroPagar}
              </span>
            )}
          </span>
        )}
      </ConfirmDialog>
    </div>
  )
}

function LinhaConta({
  conta, aoPagar, aoPararRepeticao, parando,
}: { conta: Conta; aoPagar: () => void; aoPararRepeticao: () => void; parando: boolean }) {
  const pago = conta.status === 'pago'
  const atrasada = conta.vencida
  return (
    <Card className={cn('flex flex-col gap-3', pago && 'bg-papel-2', atrasada && 'border-barro/40')}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="flex flex-wrap items-center gap-2 text-base font-medium text-tinta">
            <span className="truncate">{conta.credor_nome}</span>
            <Badge tom={pago ? 'sucesso' : atrasada ? 'erro' : 'atencao'}>
              {pago ? 'Pago' : atrasada ? 'Atrasada' : 'A pagar'}
            </Badge>
            {conta.credor_tipo && <Badge tom="neutro">{ROTULO_CREDOR[conta.credor_tipo]}</Badge>}
            {conta.repete && <Badge tom="neutro">{conta.repete === 'quinzenal' ? 'Repete a cada 15 dias' : 'Repete todo mês'}</Badge>}
          </span>
          <span className="text-sm text-tinta-2">{conta.descricao}</span>
          <span className={cn('text-xs', atrasada ? 'font-medium text-barro' : 'text-tinta-2')}>
            {conta.vencimento
              ? `${atrasada ? 'Venceu em' : 'Vence em'} ${dataBr(conta.vencimento)}`
              : 'Sem vencimento'}
          </span>
          {conta.repete && conta.proxima_vencimento && conta.proxima_aparece_em && (
            <span className="text-xs text-tinta-2">
              A próxima, de {dataBr(conta.proxima_vencimento)}, entra na lista em {dataBr(conta.proxima_aparece_em)}{' '}
              ({conta.repete === 'quinzenal' ? '15' : '30'} dias antes do vencimento).
            </span>
          )}
        </div>
        <span className={cn('tabular text-2xl', pago ? 'text-tinta-2' : 'text-salvia')}>
          {formatarCentavos(conta.valor_centavos)}
        </span>
      </div>

      {(!pago || conta.repete) && (
        <div className="flex flex-wrap gap-2">
          {!pago && <Button onClick={aoPagar}>Marcar como pago</Button>}
          {conta.repete && (
            <Button variante="secondary" loading={parando} onClick={aoPararRepeticao}>
              Parar de repetir
            </Button>
          )}
        </div>
      )}
    </Card>
  )
}
