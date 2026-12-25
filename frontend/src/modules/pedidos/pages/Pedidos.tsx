import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { PedidoCard } from '@/shared/contracts/_generated/pedidos'
import type { ModalidadePedido, OrigemPedido, StatusPedido } from '@/shared/contracts/_generated/enums'
import { ApiError } from '@/shared/api_client'
import { diaSaoPaulo, formatarCentavos, formatarData, precisaPerguntarForma } from '@/shared/format'
import { useEstadoRealtime, useRealtime } from '@/shared/realtime'
import { useLojaAtiva, usePodeNaLojaAtiva } from '@/shared/tenant'
import { Badge, Button, Card, cn, ConfirmDialog, EmptyState, ErrorState, FormaEntregaDialog, proximaAba, SegmentedControl, Skeleton, useToast, type FormaNaEntrega, Contador } from '@/shared/ui'
import { ClipboardList, Plus } from 'lucide-react'
import { useKanban, useMudarStatus } from '../api'
import { ColunaKanban } from '../components/ColunaKanban'
import { DetalhePedidoDialog } from '../components/DetalhePedidoDialog'
import { EncomendasSemana } from '../components/EncomendasSemana'
import { PedidoNovoDialog } from '../components/PedidoNovoDialog'
import { MotivoProblemaDialog } from '../components/MotivoProblemaDialog'
import { MoverPedidoDialog } from '../components/MoverPedidoDialog'
import { avisoConclusaoEncomenda, chegouPedidoNovo, COLUNAS, motivoNaoSoltar, primeiraColunaComPedido } from '../estados'
import type { ColunaKanban as Coluna } from '@/shared/contracts/_generated/pedidos'

type FiltroModalidade = 'todas' | ModalidadePedido
type FiltroOrigem = 'todas' | OrigemPedido

const OPCOES_MODALIDADE = [
  { value: 'todas', label: 'Todos' },
  { value: 'entrega', label: 'Entrega' },
  { value: 'retirada', label: 'Retirada' },
] as const

const OPCOES_ORIGEM = [
  { value: 'todas', label: 'Toda origem' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'ifood', label: 'iFood' },
  { value: 'outro', label: 'Outra plataforma' },
  { value: 'manual', label: 'Manual' },
] as const

const OPCOES_VISAO = [
  { value: 'quadro', label: 'Quadro do dia' },
  { value: 'encomendas', label: 'Encomendas da semana' },
] as const

const DESTAQUE_MS = 6000

/** Relogio de apresentacao (tempo decorrido nos cards). Nao decide etapa nem agendamento. */
function useAgora(intervaloMs = 30000): number {
  const [agora, setAgora] = useState(() => Date.now())
  useEffect(() => {
    const t = window.setInterval(() => setAgora(Date.now()), intervaloMs)
    return () => window.clearInterval(t)
  }, [intervaloMs])
  return agora
}

export default function Pedidos() {
  // Cancelar e marcar problema exigem `pedidos:gerir` na api; sem a permissão o botão não aparece.
  const podeGerir = usePodeNaLojaAtiva('pedidos:gerir')
  const [modalidade, setModalidade] = useState<FiltroModalidade>('todas')
  const [origem, setOrigem] = useState<FiltroOrigem>('todas')
  const [colunaAtiva, setColunaAtiva] = useState<Coluna>('novo')
  const [paraProblema, setParaProblema] = useState<PedidoCard | null>(null)
  const [cancelando, setCancelando] = useState(false)
  const [visao, setVisao] = useState<'quadro' | 'encomendas'>('quadro')
  const [novoAberto, setNovoAberto] = useState(false)
  const [detalheId, setDetalheId] = useState<string | null>(null)
  const [paraMover, setParaMover] = useState<PedidoCard | null>(null)
  const [arrastando, setArrastando] = useState<PedidoCard | null>(null)
  const [erroProblema, setErroProblema] = useState<string | null>(null)
  const [destacados, setDestacados] = useState<ReadonlySet<string>>(new Set())
  const loja = useLojaAtiva()
  const aoVivo = useEstadoRealtime() === 'ao_vivo'
  const agora = useAgora()
  const { mostrarToast } = useToast()

  // O dia de negocio e fixado na montagem; a virada do dia pede recarregar a tela.
  const [hoje] = useState(() => diaSaoPaulo(new Date().toISOString()))
  const filtros = useMemo(
    () => ({
      data: hoje,
      ...(modalidade !== 'todas' ? { modalidade } : {}),
      ...(origem !== 'todas' ? { origem } : {}),
    }),
    [hoje, modalidade, origem],
  )
  const kanban = useKanban(filtros)
  const mudar = useMudarStatus()

  // Realtime: a invalidacao de ['pedidos'] ja vem do MAPA_INVALIDACAO; aqui so destacamos o card que mudou.
  const timers = useRef(new Set<number>())
  useEffect(() => {
    const ativos = timers.current
    return () => ativos.forEach((t) => window.clearTimeout(t))
  }, [])
  useRealtime(
    'pedido.atualizado',
    useCallback((e) => {
      const id = e.payload['pedido_id']
      if (typeof id !== 'string') return
      setDestacados((atual) => new Set(atual).add(id))
      const t = window.setTimeout(() => {
        timers.current.delete(t)
        setDestacados((atual) => {
          const prox = new Set(atual)
          prox.delete(id)
          return prox
        })
      }, DESTAQUE_MS)
      timers.current.add(t)
    }, []),
  )

  // Saída fora da área e sem taxa: o servidor recusa até o dono confirmar (igual à tela Entregas).
  const [foraDaArea, setForaDaArea] = useState<{ card: PedidoCard; para: StatusPedido } | null>(null)
  // Voltar um pedido de Entregue: o servidor explica o efeito no caixa e no acerto e pede confirmação.
  const [voltarEntregue, setVoltarEntregue] = useState<{ card: PedidoCard; para: StatusPedido; texto: string } | null>(null)
  // Entregue pede a forma de pagamento num toque, marcada com a que o cliente informou.
  const [formaEntrega, setFormaEntrega] = useState<PedidoCard | null>(null)
  const movidosParaNovo = useRef(new Set<string>())
  const aoMudar = useCallback(
    (card: PedidoCard, para: StatusPedido, confirmarForaDaArea = false, confirmarVoltar = false, forma?: FormaNaEntrega) => {
      // Voltar um pedido para Novo não é pedido chegando: a tela não avisa "Chegou um pedido novo".
      if (para === 'novo') movidosParaNovo.current.add(card.id)
      mudar.mutate(
        {
          id: card.id,
          para,
          ...(forma ? { forma_pagamento: forma } : {}),
          ...(confirmarForaDaArea ? { confirmar_fora_da_area: true } : {}),
          ...(confirmarVoltar ? { confirmar_voltar_entregue: true } : {}),
        },
        {
          onSuccess: () => {
            setForaDaArea(null)
            setVoltarEntregue(null)
            setFormaEntrega(null)
            // No celular o cartão some da aba: o aviso diz para onde ele foi.
            const etapa = para === 'entregue' && card.modalidade === 'retirada' ? 'Entregue ou retirado' : COLUNAS.find((c) => c.chave === para)?.titulo
            mostrarToast(`Pedido ${card.codigo} foi para ${etapa ?? 'a nova etapa'}.`)
          },
          onError: (e) => {
            if (e instanceof ApiError && e.code === 'fora_da_area_sem_taxa' && !confirmarForaDaArea) {
              setForaDaArea({ card, para })
              return
            }
            if (e instanceof ApiError && e.code === 'confirmar_voltar_entregue' && !confirmarVoltar) {
              setVoltarEntregue({ card, para, texto: e.message })
              return
            }
            setForaDaArea(null)
            setVoltarEntregue(null)
            setFormaEntrega(null)
            mostrarToast(e instanceof ApiError ? e.message : 'Não foi possível mudar o pedido.', { tom: 'erro' })
          },
        },
      )
    },
    [mudar, mostrarToast],
  )

  // Concluir encomenda com saldo em aberto ou de data futura pede confirmação (marcos-r12-001).
  const [concluindo, setConcluindo] = useState<{ card: PedidoCard; texto: string } | null>(null)
  const entregar = useCallback(
    (card: PedidoCard) => {
      if (precisaPerguntarForma(card.situacao_pagamento)) setFormaEntrega(card)
      else aoMudar(card, 'entregue')
    },
    [aoMudar],
  )
  const pedirMudar = useCallback(
    (card: PedidoCard, para: StatusPedido) => {
      if (para === 'entregue' && card.status !== 'entregue') {
        const dia = card.agendado_para ? diaSaoPaulo(card.agendado_para) : null
        const aviso = avisoConclusaoEncomenda(card, hoje, dia, formatarCentavos)
        if (aviso) {
          setConcluindo({ card, texto: aviso.texto })
          return
        }
        entregar(card)
        return
      }
      aoMudar(card, para)
    },
    [aoMudar, entregar, hoje],
  )

  // Vale para o arrastar e para a janela Mover: 'problema' pede motivo (abre o dialog); o resto muda direto.
  const levarPara = useCallback(
    (card: PedidoCard, chave: Coluna) => {
      const motivo = motivoNaoSoltar(card, chave)
      if (motivo) {
        mostrarToast(motivo, { tom: 'erro' })
        return
      }
      if (chave === 'problema') {
        setErroProblema(null)
        setCancelando(false)
        setParaProblema(card)
        return
      }
      pedirMudar(card, chave)
    },
    [mostrarToast, pedirMudar],
  )
  const aoSoltar = useCallback(
    (chave: Coluna) => {
      const card = arrastando
      setArrastando(null)
      if (card) levarPara(card, chave)
    },
    [arrastando, levarPara],
  )

  const confirmarProblema = (motivo: string) => {
    if (!paraProblema) return
    setErroProblema(null)
    mudar.mutate(
      { id: paraProblema.id, para: cancelando ? 'cancelado' : 'problema', motivo },
      {
        onSuccess: () => setParaProblema(null),
        onError: (e) => setErroProblema(e instanceof ApiError ? e.message : cancelando ? 'Não foi possível cancelar o pedido.' : 'Não foi possível marcar o problema.'),
      },
    )
  }

  const colunas = kanban.data?.colunas
  const total = COLUNAS.reduce((s, c) => s + (colunas?.[c.chave]?.itens.length ?? 0), 0) + (colunas?.cancelado?.itens.length ?? 0)
  const abertos = (['novo', 'em_preparo', 'pronto', 'saiu_entrega'] as const).reduce((s, k) => s + (colunas?.[k]?.itens.length ?? 0), 0)
  // Cancelado tem status próprio: aparece dentro da coluna Problema, mas conta à parte.
  const cancelados = colunas?.cancelado?.itens.length ?? 0
  const problemas = colunas?.problema?.itens.length ?? 0
  // Pedido novo chegando: avisa em qualquer aba, inclusive em "Novo" (a dona cozinha de costas para a tela e
  // só o contador subir não basta). Em outra aba, marca também a aba "Novo". Compara os ids (e não a contagem):
  // um pedido novo que chega junto com outro que sai de "Novo" também avisa.
  const cardsNovo = colunas?.novo?.itens
  const idsNovos = cardsNovo ? cardsNovo.map((c) => c.id).join(',') : null
  const cardsNovoRef = useRef(cardsNovo)
  const colunaAtivaRef = useRef(colunaAtiva)
  useEffect(() => {
    cardsNovoRef.current = cardsNovo
    colunaAtivaRef.current = colunaAtiva
  })
  const novosVistos = useRef<ReadonlySet<string> | null>(null)
  const lancouEm = useRef(0)
  const [novoNaoVisto, setNovoNaoVisto] = useState(false)
  useEffect(() => {
    if (idsNovos === null) return
    const agoraIds = new Set(idsNovos ? idsNovos.split(',') : [])
    const antes = novosVistos.current
    novosVistos.current = agoraIds
    const conhecidos = new Set([...(antes ?? []), ...movidosParaNovo.current])
    if (antes === null || !chegouPedidoNovo(conhecidos, [...agoraIds])) return
    // O pedido que a própria dona acabou de lançar já tem o aviso "Pedido ... lançado".
    if (Date.now() - lancouEm.current < 6000) return
    if (colunaAtivaRef.current !== 'novo') setNovoNaoVisto(true)
    const chegados = (cardsNovoRef.current ?? []).filter((c) => !conhecidos.has(c.id))
    const nome = chegados.length === 1 ? chegados[0]?.cliente_nome : null
    // Fica mais tempo na tela que o aviso comum: quem está na cozinha olha de relance.
    mostrarToast(
      chegados.length > 1 ? `Chegaram ${chegados.length} pedidos novos.` : nome ? `Chegou um pedido novo de ${nome}.` : 'Chegou um pedido novo.',
      { duracaoMs: 12000 },
    )
  }, [idsNovos, mostrarToast])
  // Primeira carga: abre na primeira etapa que tem pedido (antes ficava em "Novo", vazio, e o dono achava que não havia nada).
  const abriuNaPrimeira = useRef(false)
  useEffect(() => {
    if (abriuNaPrimeira.current || !colunas) return
    abriuNaPrimeira.current = true
    const contagem: Partial<Record<Coluna, number>> = {}
    for (const c of COLUNAS) contagem[c.chave] = colunas[c.chave]?.itens.length ?? 0
    setColunaAtiva(primeiraColunaComPedido(contagem))
  }, [colunas])
  const escolherColuna = (chave: Coluna) => {
    setColunaAtiva(chave)
    if (chave === 'novo') setNovoNaoVisto(false)
  }
  const ocupadoId = mudar.isPending ? (mudar.variables?.id ?? null) : null

  return (
    <div>
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-linha pb-4">
        <div>
          <h1 className="text-2xl text-salvia md:text-3xl">Pedidos{loja ? ` · ${loja.nome}` : ''}</h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-tinta-2">
            <Badge tom={aoVivo ? 'sucesso' : 'erro'} className="gap-1.5 px-2 leading-4">
              <span className="relative flex size-1.5" aria-hidden>
                {aoVivo && <span className="absolute inline-flex size-full animate-ping rounded-full bg-folha opacity-60" />}
                <span className={cn('relative inline-flex size-1.5 rounded-full', aoVivo ? 'bg-folha' : 'bg-barro')} />
              </span>
              {aoVivo ? 'Ao vivo' : 'Reconectando'}
            </Badge>
            <span>Hoje, {formatarData(new Date(agora).toISOString())}. Atualiza sozinho quando um pedido muda.</span>
          </p>
        </div>
        {podeGerir && (
          <Button data-guia="pedidos.novo" onClick={() => setNovoAberto(true)}>
            <Plus className="size-4" aria-hidden /> Novo pedido
          </Button>
        )}
        <dl data-guia="pedidos.resumo" className="flex w-full items-stretch divide-x divide-linha overflow-hidden rounded-card border border-linha bg-cartao md:w-auto" aria-label="Resumo do dia">
          <Contador denso valor={total} rotulo="Pedidos" />
          <Contador denso valor={abertos} rotulo="Abertos" />
          <Contador denso valor={problemas} rotulo="Problemas" alerta={problemas > 0} />
          <Contador denso valor={cancelados} rotulo="Cancelados" />
        </dl>
      </header>

      <div data-guia="pedidos.visao" className="mt-3 w-fit max-w-full">
        <SegmentedControl ariaLabel="Visão dos pedidos" value={visao} onChange={setVisao} options={OPCOES_VISAO} />
      </div>
      {visao === 'encomendas' && <EncomendasSemana aoAbrirDetalhe={(c) => setDetalheId(c.id)} />}

      <div hidden={visao !== 'quadro'} data-testid="filtros-quadro" data-guia="pedidos.filtros" className="mb-1 mt-3 flex flex-wrap gap-2.5 md:mb-4 md:mt-3.5">
        <SegmentedControl ariaLabel="Modalidade" value={modalidade} onChange={setModalidade} options={OPCOES_MODALIDADE} />
        {/* Cinco origens não cabem no celular: a pílula rola em vez de quebrar em duas linhas. */}
        <div className="max-w-full overflow-x-auto">
          <SegmentedControl ariaLabel="Origem" value={origem} onChange={setOrigem} options={OPCOES_ORIGEM} semQuebra />
        </div>
      </div>

      {visao === 'quadro' && kanban.isPending && <EsqueletoQuadro />}
      {visao === 'quadro' && kanban.isError && <ErrorState aoTentarDeNovo={() => void kanban.refetch()} className="mt-4" />}

      {visao === 'quadro' && kanban.isSuccess && total === 0 && modalidade === 'todas' && origem === 'todas' && (
        <EmptyState
          className="mt-4"
          icone={<ClipboardList className="size-7" aria-hidden />}
          titulo="Nenhum pedido por enquanto"
          descricao="Quando um cliente pedir pelo WhatsApp, o pedido aparece aqui sozinho."
        />
      )}

      {visao === 'quadro' && kanban.isSuccess && (total > 0 || modalidade !== 'todas' || origem !== 'todas') && (
        <>
          <div
            role="tablist"
            aria-label="Colunas do quadro"
            data-guia="pedidos.etapas"
            onKeyDown={(e) => {
              const prox = proximaAba(e.key, COLUNAS.findIndex((c) => c.chave === colunaAtiva), COLUNAS.length)
              const coluna = prox === null ? undefined : COLUNAS[prox]
              if (prox === null || !coluna) return
              e.preventDefault()
              escolherColuna(coluna.chave)
              e.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]')[prox]?.focus()
            }}
            className="sticky top-[60px] z-[4] -mx-4 flex flex-wrap gap-1.5 bg-papel px-4 pb-2.5 pt-2 md:hidden">
            {COLUNAS.map((c) => {
              const ativa = colunaAtiva === c.chave
              return (
                <button // kit-excecao: abas do kanban, composição só de pedidos
                  key={c.chave}
                  type="button"
                  role="tab"
                  aria-selected={ativa}
                  aria-controls={`coluna-${c.chave}`}
                  tabIndex={ativa ? 0 : -1}
                  onClick={() => escolherColuna(c.chave)}
                  className={cn(
                    'inline-flex min-h-11 flex-none items-center gap-1.5 rounded-pill border px-3.5 text-sm',
                    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-salvia',
                    ativa ? 'border-salvia bg-salvia font-bold text-sobre-marca' : 'border-linha bg-cartao text-tinta-2',
                    c.chave === 'novo' && novoNaoVisto && !ativa && 'border-folha bg-folha/10 font-bold text-folha-texto',
                  )}
                >
                  {c.chave === 'entregue' ? 'Concluído' : c.tituloCurto}
                  <Badge
                    className={cn(
                      'px-1.5 leading-4 tabular-nums',
                      ativa ? 'bg-sobre-marca/20 text-sobre-marca' : c.chave === 'problema' && problemas > 0 ? 'bg-barro/10 text-barro-texto' : 'bg-papel-2 text-tinta-2',
                    )}
                  >
                    {c.chave === 'problema' ? problemas : (colunas?.[c.chave]?.itens.length ?? 0)}
                  </Badge>
                </button>
              )
            })}
          </div>

          <div className="md:grid md:auto-cols-[minmax(284px,1fr)] md:grid-flow-col md:items-stretch md:gap-3.5 md:overflow-x-auto md:pb-3">
            {COLUNAS.map((c) => {
              const col = colunas?.[c.chave]
              return (
                <ColunaKanban
                  key={c.chave}
                  chave={c.chave}
                  titulo={c.chave === 'entregue' ? 'Entregue ou retirado' : c.titulo}
                  itens={col?.itens ?? []}
                  cancelados={c.chave === 'problema' ? (colunas?.cancelado?.itens ?? []) : undefined}
                  temMais={col?.proximoCursor != null}
                  ativaNoMobile={colunaAtiva === c.chave}
                  agora={agora}
                  destacados={destacados}
                  ocupadoId={ocupadoId}
                  arrastando={arrastando}
                  aoSoltar={aoSoltar}
                  aoAbrirMover={podeGerir ? setParaMover : undefined}
                  aoAbrirDetalhe={(card) => setDetalheId(card.id)}
                  aoArrastarInicio={setArrastando}
                  aoArrastarFim={() => setArrastando(null)}
                  aoMarcarProblema={podeGerir ? (card) => {
                    setErroProblema(null)
                    setCancelando(false)
                    setParaProblema(card)
                  } : undefined}
                  aoCancelarPedido={podeGerir ? (card) => {
                    setErroProblema(null)
                    setCancelando(true)
                    setParaProblema(card)
                  } : undefined}
                />
              )
            })}
          </div>
        </>
      )}

      <PedidoNovoDialog aberto={novoAberto} aoFechar={() => setNovoAberto(false)} aoLancar={() => {
          lancouEm.current = Date.now()
          // O pedido lançado à mão nasce em Novo: leva a tela para lá, mesmo com outra aba aberta.
          escolherColuna('novo')
        }} />
      <DetalhePedidoDialog pedidoId={detalheId} aoFechar={() => setDetalheId(null)} />

      <MoverPedidoDialog
        card={paraMover}
        ocupado={paraMover != null && ocupadoId === paraMover.id}
        aoEscolher={(status) => {
          const card = paraMover
          setParaMover(null)
          if (card) levarPara(card, status)
        }}
        aoCancelar={() => setParaMover(null)}
      />

      <ConfirmDialog
        aberto={concluindo !== null}
        titulo="Concluir a encomenda"
        textoConfirmar="Concluir"
        textoCancelar="Voltar"
        carregando={mudar.isPending}
        onConfirmar={() => {
          const c = concluindo
          setConcluindo(null)
          if (c) entregar(c.card)
        }}
        onCancelar={() => setConcluindo(null)}
      >
        {concluindo?.texto}
      </ConfirmDialog>

      <FormaEntregaDialog
        aberto={formaEntrega !== null}
        codigo={formaEntrega?.codigo ?? null}
        formaInformada={formaEntrega?.forma_pagamento ?? null}
        carregando={mudar.isPending}
        onEscolher={(forma) => formaEntrega && aoMudar(formaEntrega, 'entregue', false, false, forma)}
        onCancelar={() => setFormaEntrega(null)}
      />

      <ConfirmDialog
        aberto={voltarEntregue !== null}
        titulo="Voltar um pedido entregue"
        textoConfirmar="Voltar o pedido"
        textoCancelar="Deixar como está"
        carregando={mudar.isPending}
        onConfirmar={() => voltarEntregue && aoMudar(voltarEntregue.card, voltarEntregue.para, false, true)}
        onCancelar={() => setVoltarEntregue(null)}
      >
        {voltarEntregue?.texto}
      </ConfirmDialog>

      <ConfirmDialog
        aberto={foraDaArea !== null}
        titulo="Entrega fora da área e sem taxa"
        textoConfirmar="Sair mesmo assim"
        textoCancelar="Voltar"
        carregando={mudar.isPending}
        onConfirmar={() => foraDaArea && aoMudar(foraDaArea.card, foraDaArea.para, true)}
        onCancelar={() => setForaDaArea(null)}
      >
        O pedido {foraDaArea?.card.codigo} está fora da área de entrega e com taxa de R$ 0,00. Combine a taxa com o
        cliente antes de sair, ou confirme para sair sem cobrar.
      </ConfirmDialog>

      <MotivoProblemaDialog
        codigo={paraProblema?.codigo ?? null}
        cancelamento={cancelando}
        sinalPagoCentavos={paraProblema?.sinal_centavos ?? 0}
        carregando={mudar.isPending}
        erro={erroProblema}
        aoConfirmar={confirmarProblema}
        aoCancelar={() => setParaProblema(null)}
      />
    </div>
  )
}

function EsqueletoQuadro() {
  return (
    <div aria-busy="true" aria-label="Carregando pedidos" className="mt-4 grid gap-3.5 md:auto-cols-[minmax(284px,1fr)] md:grid-flow-col md:overflow-hidden">
      {[0, 1, 2].map((i) => (
        <Card key={i} className="grid content-start gap-2.5 bg-papel-2 p-3">
          <Skeleton className="h-5 w-1/2" />
          <Skeleton className="h-26" />
          <Skeleton className="h-26" />
        </Card>
      ))}
    </div>
  )
}
