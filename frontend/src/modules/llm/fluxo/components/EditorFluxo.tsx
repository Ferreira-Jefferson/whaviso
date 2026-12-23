// Editor estruturado do grafo: lista de etapas com configuracao e destino de cada saida, mais
// salvar rascunho, validar, publicar, ativar e historico de versoes. (Sem canvas: o grafo e dado
// serializavel e o editor em lista cobre todas as operacoes.) A regra de validade e do servidor.
import { useEffect, useState } from 'react'
import { ArrowLeft, History, Plus } from 'lucide-react'
import {
  Badge,
  Banner,
  Button,
  ConfirmDialog,
  ErrorState,
  SegmentedControl,
  Select,
  Skeleton,
  useToast,
  Pagina,
  Card,
} from '@/shared/ui'
import { FLUXO_LIMITES, FLUXO_PADRAO, type FluxoGrafo, type FluxoValidacao } from '@/shared/contracts/_generated/fluxo'
import {
  useAtivarFluxo,
  useFluxo,
  usePublicarFluxo,
  useRestaurarVersao,
  useSalvarRascunho,
  useValidarRascunho,
  type Fluxo,
  type ItemCatalogo,
  type ResumoVersao,
} from '../api'
import { ApiError } from '@/shared/api_client'
import {
  adicionarNode,
  definirConfig,
  definirTransicao,
  grafosIguais,
  removerNode,
  trocarTipo,
} from '../grafo'
import { mensagemErro, rotuloNode, rotulosEtapas } from '../estados'
import { CartaoNode } from './CartaoNode'
import { DialogVersoes } from './DialogVersoes'
import { PainelValidacao } from './PainelValidacao'
import { FluxoCanvas } from '../canvas/FluxoCanvas'

interface Props {
  fluxoId: string
  catalogo: ItemCatalogo[]
  onVoltar: () => void
}

/** Carrega o fluxo e monta o editor (remonta quando o grafo do servidor muda por restauracao). */
export function EditorFluxo({ fluxoId, catalogo, onVoltar }: Props) {
  const consulta = useFluxo(fluxoId)
  const [recarga, setRecarga] = useState(0)
  if (consulta.isPending) return <Skeleton className="h-48 w-full" />
  if (consulta.isError) return <ErrorState aoTentarDeNovo={() => void consulta.refetch()} />
  return (
    <Corpo
      key={`${fluxoId}:${recarga}`}
      fluxo={consulta.data}
      catalogo={catalogo}
      onVoltar={onVoltar}
      onRecarregar={async () => {
        await consulta.refetch()
        setRecarga((r) => r + 1)
      }}
    />
  )
}

function Corpo({
  fluxo,
  catalogo,
  onVoltar,
  onRecarregar,
}: {
  fluxo: Fluxo
  catalogo: ItemCatalogo[]
  onVoltar: () => void
  onRecarregar: () => Promise<void>
}) {
  const { mostrarToast } = useToast()
  const salvarMut = useSalvarRascunho()
  const validarMut = useValidarRascunho()
  const publicarMut = usePublicarFluxo()
  const ativarMut = useAtivarFluxo()
  const restaurarMut = useRestaurarVersao()

  const origem: FluxoGrafo = fluxo.rascunho?.grafo ?? fluxo.publicada?.grafo ?? FLUXO_PADRAO
  const [grafo, setGrafo] = useState<FluxoGrafo>(origem)
  const [salvo, setSalvo] = useState<FluxoGrafo>(origem)
  const [temRascunho, setTemRascunho] = useState(fluxo.rascunho !== null)
  const [base, setBase] = useState<string | undefined>(fluxo.rascunho?.atualizado_em)
  const [validacao, setValidacao] = useState<FluxoValidacao | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [confirmarPublicar, setConfirmarPublicar] = useState(false)
  const [versoesAberto, setVersoesAberto] = useState(false)
  const [restaurar, setRestaurar] = useState<ResumoVersao | null>(null)
  const [novoTipo, setNovoTipo] = useState(catalogo[0]?.tipo ?? 'saudacao')
  const [vista, setVista] = useState<'mapa' | 'lista'>('lista')
  // Objeto novo a cada pedido: pedir a mesma etapa de novo abre o cartão de novo.
  const [alvo, setAlvo] = useState<{ id: string } | null>(null)
  const selecionado = alvo?.id ?? null

  const dirty = !grafosIguais(grafo, salvo)
  const ocupado =
    salvarMut.isPending || validarMut.isPending || publicarMut.isPending || ativarMut.isPending || restaurarMut.isPending
  const noLimite = grafo.nodes.length >= FLUXO_LIMITES.nodes

  function editar(fn: (g: FluxoGrafo) => FluxoGrafo) {
    setGrafo(fn)
    setValidacao(null)
    setErro(null)
  }

  /** Salva o grafo local como rascunho (se houver mudanca ou ainda nao existir rascunho). */
  async function persistir(): Promise<boolean> {
    if (!dirty && temRascunho) return true
    try {
      const r = await salvarMut.mutateAsync({ id: fluxo.id, grafo, atualizado_em_base: base })
      setSalvo(grafo)
      setTemRascunho(true)
      setBase(r.rascunho?.atualizado_em)
      return true
    } catch (e) {
      setErro(mensagemErro(e, 'Não foi possível salvar o rascunho.'))
      return false
    }
  }

  async function aoSalvar() {
    setErro(null)
    if (await persistir()) mostrarToast('Rascunho salvo.', { tom: 'sucesso' })
  }

  async function checar(): Promise<FluxoValidacao | null> {
    try {
      const r = await validarMut.mutateAsync({ id: fluxo.id })
      setValidacao(r)
      return r
    } catch (e) {
      setErro(mensagemErro(e, 'Não foi possível validar o fluxo.'))
      return null
    }
  }

  async function aoValidar() {
    setErro(null)
    if (!(await persistir())) return
    await checar()
  }

  async function aoPublicar() {
    setConfirmarPublicar(false)
    setErro(null)
    if (!(await persistir())) return
    try {
      await publicarMut.mutateAsync({ id: fluxo.id })
      setTemRascunho(false)
      setBase(undefined)
      setValidacao(null)
      mostrarToast('Fluxo publicado.', { tom: 'sucesso' })
    } catch (e) {
      setErro(mensagemErro(e, 'Não foi possível publicar o fluxo.'))
      if (e instanceof ApiError && e.code === 'grafo_invalido') await checar()
    }
  }

  async function aoAtivar(ativo: boolean) {
    setErro(null)
    try {
      await ativarMut.mutateAsync({ id: fluxo.id, ativo })
      mostrarToast(ativo ? 'Fluxo ativado: o atendente passa a seguir este fluxo.' : 'Fluxo desativado.', { tom: 'sucesso' })
    } catch (e) {
      setErro(
        e instanceof ApiError && e.status === 409
          ? 'Publique uma versão antes de ativar.'
          : mensagemErro(e, 'Não foi possível alterar o estado do fluxo.'),
      )
    }
  }

  async function aoRestaurar() {
    if (!restaurar) return
    try {
      await restaurarMut.mutateAsync({ id: fluxo.id, versao: restaurar.versao })
      setRestaurar(null)
      setVersoesAberto(false)
      mostrarToast(`Versão ${restaurar.versao} restaurada como rascunho.`, { tom: 'sucesso' })
      await onRecarregar()
    } catch (e) {
      setRestaurar(null)
      setErro(mensagemErro(e, 'Não foi possível restaurar a versão.'))
    }
  }

  /** O cartão removido levava o foco junto: passa para o cartão que ficou no lugar dele. */
  function remover(id: string, posicao: number) {
    editar((g) => removerNode(g, id))
    requestAnimationFrame(() => {
      const cabecalhos = document.querySelectorAll<HTMLElement>('li[id^="node-"] button[aria-expanded]')
      cabecalhos[Math.min(posicao, cabecalhos.length - 1)]?.focus()
    })
  }

  const tipos = catalogo.map((c) => ({ value: c.tipo, label: rotuloNode(c.tipo, c.rotulo) }))
  const ativo = fluxo.ativo
  const podePublicar = temRascunho || dirty
  // Erros e avisos num array so (a UI marca a etapa; a validade e do servidor).
  const problemas = (validacao?.erros ?? []).concat(validacao?.avisos ?? [])

  /** Do mapa e do painel de validação: leva à lista, com a etapa aberta, onde ela se edita. */
  function irParaEtapa(id: string) {
    setAlvo({ id })
    setVista('lista')
  }

  // A lista remonta ao trocar de vista: depois de montar, rola até a etapa escolhida e leva o foco
  // para ela (quem veio pelo teclado continua dali).
  useEffect(() => {
    if (vista !== 'lista' || !alvo) return
    const cartao = document.getElementById(`node-${alvo.id}`)
    cartao?.scrollIntoView({ block: 'center' })
    cartao?.querySelector('button')?.focus({ preventScroll: true })
  }, [vista, alvo])

  return (
    <Pagina
      antes={
        <Button type="button" variante="ghost" tamanho="sm" onClick={onVoltar} className="-ml-3 mb-3">
          <ArrowLeft className="size-4" aria-hidden /> Todos os fluxos
        </Button>
      }
      titulo={fluxo.nome}
      descricao={
        fluxo.publicada
          ? `Versão ${fluxo.publicada.versao} publicada${temRascunho || dirty ? ', com alterações em rascunho.' : '.'}`
          : 'Ainda não publicado.'
      }
      acoes={
        <>
          {ativo && <Badge tom="sucesso">Ativo</Badge>}
          {(temRascunho || dirty) && <Badge tom="atencao">{dirty ? 'Alterações não salvas' : 'Rascunho'}</Badge>}
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-2">
          <Button variante="secondary" loading={salvarMut.isPending} disabled={ocupado || !dirty} onClick={() => void aoSalvar()}>
            Salvar rascunho
          </Button>
          <Button variante="secondary" loading={validarMut.isPending} disabled={ocupado} onClick={() => void aoValidar()}>
            Validar
          </Button>
          <Button loading={publicarMut.isPending} disabled={ocupado || !podePublicar} onClick={() => setConfirmarPublicar(true)}>
            Publicar
          </Button>
          {fluxo.publicada && (
            <Button
              variante={ativo ? 'ghost' : 'secondary'}
              loading={ativarMut.isPending}
              disabled={ocupado}
              onClick={() => void aoAtivar(!ativo)}
            >
              {ativo ? 'Desativar' : 'Ativar'}
            </Button>
          )}
          <Button variante="ghost" className="sm:ml-auto" onClick={() => setVersoesAberto(true)}>
            <History className="size-4" aria-hidden /> Versões
          </Button>
        </div>

        {erro && <Banner tom="erro">{erro}</Banner>}
        {validacao && <PainelValidacao resultado={validacao} aoSelecionar={irParaEtapa} />}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <SegmentedControl
            value={vista}
            onChange={setVista}
            options={[
              { value: 'lista', label: 'Lista de etapas' },
              { value: 'mapa', label: 'Mapa (só leitura)' },
            ]}
            ariaLabel="Como ver o fluxo"
          />
          <span className="text-xs text-tinta-2">
            {grafo.nodes.length === 1 ? '1 etapa' : `${grafo.nodes.length} etapas`}
          </span>
        </div>

        <Card className="flex flex-col gap-1.5 p-4">
          <span className="text-sm font-medium text-tinta">Etapa inicial</span>
          <p className="text-xs text-tinta-2">Por onde a conversa começa quando chega uma mensagem nova.</p>
          <Select
            value={grafo.inicial}
            onChange={(v) => editar((g) => ({ ...g, inicial: v }))}
            options={rotulosEtapas(grafo.nodes, catalogo).map((e) => ({ value: e.id, label: e.rotulo }))}
            ariaLabel="Etapa inicial"
            className="mt-1 sm:max-w-sm"
          />
        </Card>

        {vista === 'mapa' ? (
          <>
            <p className="text-xs text-tinta-2">Toque numa etapa para abri-la na lista e editar.</p>
          <FluxoCanvas
            grafo={grafo}
            catalogo={catalogo}
            problemas={problemas}
            selecionado={selecionado}
            onSelecionar={(id) => {
              if (id) irParaEtapa(id)
            }}
          />
          </>
        ) : (
          <ol className="flex flex-col gap-2">
            {grafo.nodes.map((n, i) => (
              <CartaoNode
                key={n.id}
                node={n}
                grafo={grafo}
                catalogo={catalogo}
                problemas={problemas.filter((p) => p.node_id === n.id)}
                indice={i + 1}
                pedidoAbrir={alvo?.id === n.id ? alvo : null}
                podeEditar
                onTrocarTipo={(tipo) =>
                  editar((g) =>
                    trocarTipo(g, n.id, tipo, catalogo.find((c) => c.tipo === tipo)?.handles.map((h) => h.id) ?? []),
                  )
                }
                onConfig={(c, v) => editar((g) => definirConfig(g, n.id, c, v))}
                onTransicao={(h, para) => editar((g) => definirTransicao(g, n.id, h, para))}
                onInicial={() => editar((g) => ({ ...g, inicial: n.id }))}
                onRemover={() => remover(n.id, i)}
              />
            ))}
          </ol>
        )}

        <div className="flex flex-col gap-2 rounded-card border border-dashed border-linha bg-cartao p-4 sm:flex-row sm:items-center">
          <Select value={novoTipo} onChange={setNovoTipo} options={tipos} ariaLabel="Tipo da nova etapa" className="sm:w-64" />
          <Button variante="secondary" disabled={noLimite} onClick={() => editar((g) => adicionarNode(g, novoTipo).grafo)}>
            <Plus className="size-4" aria-hidden /> Adicionar etapa
          </Button>
          {noLimite && <span className="text-xs text-tinta-2">Limite de {FLUXO_LIMITES.nodes} etapas atingido.</span>}
        </div>
      </div>

      <ConfirmDialog
        aberto={confirmarPublicar}
        titulo="Publicar este fluxo?"
        textoConfirmar="Publicar"
        carregando={publicarMut.isPending}
        onConfirmar={() => void aoPublicar()}
        onCancelar={() => setConfirmarPublicar(false)}
      >
        O servidor confere o fluxo antes de publicar. A versão publicada anterior fica no histórico. Para o atendente usar,
        o fluxo precisa estar ativo.
      </ConfirmDialog>

      <DialogVersoes
        fluxoId={versoesAberto ? fluxo.id : null}
        restaurando={restaurarMut.isPending}
        onRestaurar={setRestaurar}
        onFechar={() => setVersoesAberto(false)}
      />
      <ConfirmDialog
        aberto={restaurar !== null}
        titulo={`Restaurar a versão ${restaurar?.versao ?? ''}?`}
        textoConfirmar="Restaurar"
        carregando={restaurarMut.isPending}
        onConfirmar={() => void aoRestaurar()}
        onCancelar={() => setRestaurar(null)}
      >
        Ela vira o seu rascunho e substitui o rascunho atual e qualquer alteração não salva. A versão publicada não muda.
      </ConfirmDialog>
    </Pagina>
  )
}
