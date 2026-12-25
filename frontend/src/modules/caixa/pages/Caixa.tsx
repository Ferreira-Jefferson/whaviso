// /caixa: PDV / caixa fisico do restaurante. Se nao ha sessao aberta, botao Abrir caixa
// (saldo inicial). Com sessao aberta: resumo (totais por forma, movimentos) e as acoes
// Registrar venda / Sangria / Suprimento / Fechar caixa. Tudo em centavos.
// Estados loading/empty/error; mobile-first. Rota 'caixa' (grupo painel).
import { useRef, useState } from 'react'
import { Lock, Minus, Plus, TrendingUp, Wallet } from 'lucide-react'
import { Banner, Button, Card, EmptyState, ErrorState, Pagina, SectionHeader, Skeleton, useLevarFoco, useToast } from '@/shared/ui'
import { ApiError } from '@/shared/api_client'
import { useLojaAtiva } from '@/shared/tenant'
import { formatarCentavos } from '@/shared/format'
import type { MovimentoEntrada } from '@/shared/contracts/_generated/caixa'
import {
  useAbrirCaixa,
  useFecharCaixa,
  useIncluirAnteriores,
  useRegistrarMovimento,
  useRelatorioCaixa,
  useSessaoAberta,
  useUltimoFechado,
} from '../api'
import { AbrirCaixaDialog } from '../components/AbrirCaixaDialog'
import { FecharCaixaDialog } from '../components/FecharCaixaDialog'
import { FiadoSecao } from '../components/FiadoSecao'
import { MovimentoDialog } from '../components/MovimentoDialog'
import { ResumoSessao } from '../components/ResumoSessao'
import { CONFIG_MOVIMENTO, textoAntesDaAbertura, avisoFecharAntesDaAbertura, tomDaDiferenca, type TipoMovimentoManual } from '../estados'

type DialogAtivo = 'abrir' | 'fechar' | TipoMovimentoManual | null

function mensagemErro(e: unknown, fallback: string): string {
  return e instanceof ApiError ? e.message : fallback
}

export default function Caixa() {
  const lojaNome = useLojaAtiva()?.nome
  const sessao = useSessaoAberta()
  const caixa = sessao.data?.caixa ?? null
  const relatorio = useRelatorioCaixa(caixa?.id)

  const abrir = useAbrirCaixa()
  const registrar = useRegistrarMovimento()
  const fechar = useFecharCaixa()
  const incluirAnteriores = useIncluirAnteriores()
  const { mostrarToast } = useToast()
  // Abrir e fechar o caixa trocam os botões da tela: o foco vai para a próxima ação.
  const levarFoco = useLevarFoco()
  const botaoAbrir = useRef<HTMLButtonElement>(null)
  const botaoVender = useRef<HTMLButtonElement>(null)

  const [dialog, setDialog] = useState<DialogAtivo>(null)
  const [erroDialog, setErroDialog] = useState<string | null>(null)
  // Caixa que acabou de fechar: o resumo (esperado x contado x diferença) fica na tela.
  const [fechadoId, setFechadoId] = useState<string | null>(null)
  // Sem caixa aberto e sem fechamento nesta visita: mostra o último caixa fechado (joana-r12-002).
  const ultimo = useUltimoFechado(sessao.isSuccess && !caixa)
  const idFechado = caixa ? null : (fechadoId ?? ultimo.data?.caixa?.id ?? null)
  const relatorioFechado = useRelatorioCaixa(idFechado)

  function abrirDialog(alvo: DialogAtivo) {
    setErroDialog(null)
    setDialog(alvo)
    // O "esperado" do diálogo de fechar precisa ser o de agora, não o de até 30 s atrás
    // (kenji-r5: R$ 105 no diálogo e R$ 215 depois de fechar).
    if (alvo === 'fechar') void relatorio.refetch()
  }

  function fecharDialog() {
    setDialog(null)
    setErroDialog(null)
  }

  function confirmarAbertura(saldoInicialCentavos: number) {
    setErroDialog(null)
    abrir.mutate(
      { saldo_inicial_centavos: saldoInicialCentavos },
      {
        onSuccess: () => {
          setFechadoId(null)
          levarFoco(() => botaoVender.current)
          fecharDialog()
          mostrarToast('Caixa aberto.')
        },
        onError: (e) => setErroDialog(mensagemErro(e, 'Não foi possível abrir o caixa.')),
      },
    )
  }

  function confirmarMovimento(entrada: MovimentoEntrada) {
    if (!caixa) return
    setErroDialog(null)
    registrar.mutate(
      { caixaId: caixa.id, ...entrada },
      {
        onSuccess: () => {
          fecharDialog()
          mostrarToast(CONFIG_MOVIMENTO[entrada.tipo as TipoMovimentoManual].sucesso)
        },
        onError: (e) => setErroDialog(mensagemErro(e, 'Não foi possível registrar o movimento.')),
      },
    )
  }

  function confirmarFechamento(dados: { saldoInformadoCentavos: number; observacoes?: string }) {
    if (!caixa) return
    setErroDialog(null)
    fechar.mutate(
      { caixaId: caixa.id, saldo_informado_centavos: dados.saldoInformadoCentavos, observacoes: dados.observacoes },
      {
        onSuccess: (resultado) => {
          levarFoco(() => botaoAbrir.current)
          fecharDialog()
          setFechadoId(resultado.id)
          const dif = resultado.diferenca_centavos ?? 0
          const tom = tomDaDiferenca(dif)
          mostrarToast(
            tom === 'exato'
              ? 'Caixa fechado. O valor bateu com o esperado.'
              : `Caixa fechado. ${tom === 'sobra' ? 'Sobra' : 'Falta'} de ${formatarCentavos(Math.abs(dif))} em relação ao esperado.`,
          )
        },
        onError: (e) => setErroDialog(mensagemErro(e, 'Não foi possível fechar o caixa.')),
      },
    )
  }

  function incluirPedidosAnteriores() {
    if (!caixa) return
    incluirAnteriores.mutate(
      { caixaId: caixa.id },
      {
        onSuccess: () => mostrarToast('Pedidos de antes da abertura incluídos no caixa.'),
        onError: (e) => mostrarToast(mensagemErro(e, 'Não foi possível incluir os pedidos.')),
      },
    )
  }

  const antes = relatorio.data?.antes_da_abertura
  const saldoEsperado = relatorio.data?.saldo_esperado_dinheiro_centavos ?? caixa?.saldo_inicial_centavos ?? 0

  return (
    <Pagina
      titulo={lojaNome ? `Caixa · ${lojaNome}` : 'Caixa'}
      descricao={
        caixa
          ? 'Registre vendas, sangrias e suprimentos e feche conferindo a gaveta.'
          : 'Abra o caixa para começar a registrar as vendas do turno.'
      }
      acoes={
        caixa ? (
          <Button data-guia="caixa.venda" ref={botaoVender} variante="primary" onClick={() => abrirDialog('venda')}>
            <Plus strokeWidth={1.75} className="size-4" aria-hidden />
            Registrar venda
          </Button>
        ) : undefined
      }
      className="animate-rise"
    >
      {sessao.isPending && (
        <div className="grid gap-4" aria-busy="true" aria-label="Carregando caixa">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Card key={i} className="grid gap-3">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-8 w-24" />
              </Card>
            ))}
          </div>
          <Skeleton className="h-40 w-full rounded-card" />
        </div>
      )}

      {sessao.isError && <ErrorState aoTentarDeNovo={() => void sessao.refetch()} />}

      {sessao.isSuccess && !caixa && (
        <EmptyState
          icone={<Wallet className="size-7" aria-hidden />}
          titulo="Nenhum caixa aberto"
          descricao="Abra o caixa informando o troco que já está na gaveta. Ao fechar, o dia soma balcão, salão, delivery e fiado recebido."
          acao={
            <Button data-guia="caixa.abrir" ref={botaoAbrir} variante="primary" onClick={() => abrirDialog('abrir')}>
              <Wallet strokeWidth={1.75} className="size-4" aria-hidden />
              Abrir caixa
            </Button>
          }
        />
      )}

      {sessao.isSuccess && caixa && (
        <div className="grid grid-cols-1 gap-5">
          <div className="flex flex-wrap items-center gap-2">
            <Button data-guia="caixa.suprimento" variante="secondary" onClick={() => abrirDialog('suprimento')}>
              <TrendingUp strokeWidth={1.75} className="size-4" aria-hidden />
              Suprimento
            </Button>
            <Button data-guia="caixa.sangria" variante="secondary" onClick={() => abrirDialog('sangria')}>
              <Minus strokeWidth={1.75} className="size-4" aria-hidden />
              Sangria
            </Button>
            <Button data-guia="caixa.fechar" variante="secondary" className="sm:ml-auto" onClick={() => abrirDialog('fechar')}>
              <Lock strokeWidth={1.75} className="size-4" aria-hidden />
              Fechar caixa
            </Button>
          </div>

          {relatorio.isPending && <Skeleton className="h-64 w-full rounded-card" />}
          {relatorio.isError && <ErrorState aoTentarDeNovo={() => void relatorio.refetch()} />}
          {antes && antes.qtd > 0 && !antes.incluido && (
            <Banner tom="atencao">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span>{textoAntesDaAbertura(antes, formatarCentavos)} Ainda não estão na conta do caixa.</span>
                <Button variante="secondary" loading={incluirAnteriores.isPending} onClick={incluirPedidosAnteriores}>
                  Incluir no caixa
                </Button>
              </div>
            </Banner>
          )}
          {relatorio.isSuccess && <ResumoSessao relatorio={relatorio.data} />}
        </div>
      )}

      {sessao.isSuccess && !caixa && relatorioFechado.isSuccess && (
        <div className="mt-6 grid grid-cols-1 gap-3">
          <SectionHeader titulo="Último caixa fechado" />
          <ResumoSessao relatorio={relatorioFechado.data} />
        </div>
      )}

      {sessao.isSuccess && (
        <div data-guia="caixa.fiado" className="mt-5 rounded-card">
          <FiadoSecao />
        </div>
      )}

      <AbrirCaixaDialog
        aberto={dialog === 'abrir'}
        carregando={abrir.isPending}
        erro={erroDialog}
        onConfirmar={confirmarAbertura}
        onFechar={fecharDialog}
      />

      <MovimentoDialog
        aberto={dialog === 'venda' || dialog === 'sangria' || dialog === 'suprimento'}
        tipo={(dialog === 'venda' || dialog === 'sangria' || dialog === 'suprimento' ? dialog : 'venda')}
        carregando={registrar.isPending}
        erro={erroDialog}
        onConfirmar={confirmarMovimento}
        onFechar={fecharDialog}
      />

      <FecharCaixaDialog
        aberto={dialog === 'fechar'}
        carregando={fechar.isPending}
        erro={erroDialog}
        saldoEsperadoCentavos={saldoEsperado}
        aviso={antes && antes.qtd > 0 && !antes.incluido ? avisoFecharAntesDaAbertura(antes, formatarCentavos) : null}
        onConfirmar={confirmarFechamento}
        onFechar={fecharDialog}
      />
    </Pagina>
  )
}
