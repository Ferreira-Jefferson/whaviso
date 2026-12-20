// Card de uma corrida (1 motoboy, N pedidos, ordem de parada). Em `montando` da para trocar o
// motoboy, reordenar (subir/descer), remover paradas, despachar ou cancelar; em `despachada`
// da para concluir. As regras (409/422) sao da api: a mensagem volta num Banner no card.
import { useState } from 'react'
import { ArrowDown, ArrowUp, X } from 'lucide-react'
import { ApiError } from '@/shared/api_client'
import { dinheiroAvoltar, formatarCentavos, formatarHora } from '@/shared/format'
import { Badge, Banner, Button, Card, ConfirmDialog, Select, useToast } from '@/shared/ui'
import {
  useAcaoCorrida,
  useReordenarParadas,
  useRemoverPedidoDaCorrida,
  useTrocarMotoboyDaCorrida,
  type AcaoCorrida,
  type Corrida,
  motoboysDasLojas,
  type MotoboyCarga,
} from '../api'
import {
  ROTULO_ESTADO_CORRIDA,
  ROTULO_ORIGEM,
  estadoDaCorrida,
  exigeConfirmarForaDaArea,
  motivoSemAviso,
  textoPagamento,
  trocoALevar,
  type MotivoSemAviso,
} from '../estados'

interface Props {
  corrida: Corrida
  motoboys: ReadonlyArray<MotoboyCarga>
  /** Nome da loja, só quando a conta tem mais de uma. */
  lojaNome?: string
  /** Esteira única: cada parada mostra a loja do próprio pedido. */
  lojaPorParada?: boolean
  /** Despachou, mas o aviso ao motoboy não saiu: a página mostra o alerta com o motivo. */
  aoSemAviso?: (motivo: MotivoSemAviso) => void
}

const TOM = { montando: 'atencao', despachada: 'marca', concluida: 'sucesso', cancelada: 'neutro' } as const

const TEXTO_SUCESSO: Record<AcaoCorrida, string> = {
  despachar: 'Corrida despachada.',
  concluir: 'Corrida concluída.',
  cancelar: 'Corrida cancelada.',
}

function mensagem(e: unknown, padrao: string): string {
  return e instanceof ApiError ? e.message : padrao
}

export function CorridaCard({ corrida, motoboys, lojaNome, lojaPorParada = false, aoSemAviso }: Props) {
  const estado = estadoDaCorrida(corrida)
  const editavel = estado === 'montando'
  const paradas = [...corrida.paradas].sort((a, b) => (a.ordem_parada ?? 0) - (b.ordem_parada ?? 0))
  // Pedido cancelado continua na lista (marcado), mas não entra em contagem, repasse nem dinheiro:
  // o link do motoboy também não o soma (diego-r12-001).
  const vivas = paradas.filter((p) => p.status !== 'cancelado')
  const repasseTotal = vivas.reduce((s, p) => s + p.valor_motoboy_centavos, 0)
  const dinheiro = dinheiroAvoltar(vivas)

  const [erro, setErro] = useState<string | null>(null)
  const [confirmarCancelar, setConfirmarCancelar] = useState(false)
  const [confirmarForaDaArea, setConfirmarForaDaArea] = useState(false)
  const paradasSemTaxa = paradas.filter(exigeConfirmarForaDaArea)
  const acao = useAcaoCorrida()
  const reordenar = useReordenarParadas()
  const remover = useRemoverPedidoDaCorrida()
  const trocarMotoboy = useTrocarMotoboyDaCorrida()
  const { mostrarToast } = useToast()
  const ocupado = acao.isPending || reordenar.isPending || remover.isPending || trocarMotoboy.isPending

  function executar(a: AcaoCorrida, confirmarForaDaArea = false) {
    setErro(null)
    acao.mutate(
      { corridaId: corrida.id, acao: a, confirmarForaDaArea },
      {
        onSuccess: (resposta) => {
          setConfirmarCancelar(false)
          setConfirmarForaDaArea(false)
          mostrarToast(TEXTO_SUCESSO[a], { tom: 'sucesso' })
          const semAviso = a === 'despachar' ? motivoSemAviso(resposta) : null
          if (semAviso) aoSemAviso?.(semAviso)
        },
        onError: (e) => {
          setConfirmarCancelar(false)
          setConfirmarForaDaArea(false)
          setErro(mensagem(e, 'Não foi possível concluir a ação.'))
        },
      },
    )
  }

  function mover(indice: number, delta: -1 | 1) {
    const ids = paradas.map((p) => p.pedido_id)
    const alvo = indice + delta
    if (alvo < 0 || alvo >= ids.length) return
    ;[ids[indice], ids[alvo]] = [ids[alvo]!, ids[indice]!]
    setErro(null)
    reordenar.mutate(
      { corridaId: corrida.id, pedidoIds: ids },
      { onError: (e) => setErro(mensagem(e, 'Não foi possível reordenar as paradas.')) },
    )
  }

  function tirar(pedidoId: string) {
    setErro(null)
    remover.mutate(
      { corridaId: corrida.id, pedidoId },
      { onError: (e) => setErro(mensagem(e, 'Não foi possível tirar o pedido da corrida.')) },
    )
  }

  function trocar(motoboyId: string) {
    if (motoboyId === '') return
    setErro(null)
    trocarMotoboy.mutate(
      { corridaId: corrida.id, motoboyId },
      { onError: (e) => setErro(mensagem(e, 'Não foi possível definir o motoboy.')) },
    )
  }

  return (
    <Card className="flex flex-col gap-4 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <span className="flex flex-wrap items-center gap-2 text-base font-medium text-tinta">
            {corrida.motoboy_nome ?? 'Sem motoboy'}
            <Badge tom={TOM[estado]}>{ROTULO_ESTADO_CORRIDA[estado]}</Badge>
            {corrida.sugerida && <Badge tom="marca">Sugerida</Badge>}
          </span>
          <span className="text-xs text-tinta-2">
            {vivas.length} {vivas.length === 1 ? 'parada' : 'paradas'}
            {paradas.length > vivas.length ? ` (${paradas.length - vivas.length} cancelado${paradas.length - vivas.length === 1 ? '' : 's'})` : ''}
            {corrida.despachada_em ? ` · saiu às ${formatarHora(corrida.despachada_em)}` : ''}
          </span>
        </div>
        {repasseTotal > 0 && (
          <span className="tabular text-sm text-tinta-2">
            Motoboy recebe <strong className="text-tinta">{formatarCentavos(repasseTotal)}</strong>
          </span>
        )}
      </div>

      {dinheiro > 0 && (
        <p className="tabular text-sm text-tinta-2">
          Dinheiro com o motoboy: <strong className="text-tinta">{formatarCentavos(dinheiro)}</strong>
        </p>
      )}

      {editavel && (
        <Select
          ariaLabel="Motoboy da corrida"
          value={corrida.motoboy_id ?? ''}
          onChange={trocar}
          disabled={ocupado}
          options={[
            { value: '', label: 'Escolher motoboy' },
            ...motoboysDasLojas(motoboys, [...new Set(corrida.paradas.map((p) => p.loja_id))]).map((m) => ({ value: m.id, label: m.nome })),
          ]}
        />
      )}

      {paradas.length === 0 ? (
        <p className="rounded-input border border-dashed border-linha px-3 py-4 text-center text-sm text-tinta-2">
          Corrida vazia. Selecione pedidos prontos e adicione aqui.
        </p>
      ) : (
        <ol className="flex flex-col divide-y divide-linha rounded-input border border-linha">
          {paradas.map((p, i) => (
            <li key={p.pedido_id} className={`flex items-center gap-3 px-3 py-2${p.status === 'cancelado' ? ' opacity-60' : ''}`}>
              <span className="tabular flex size-7 flex-none items-center justify-center rounded-pill bg-salvia-claro text-xs font-bold text-salvia">
                {i + 1}
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="flex flex-wrap items-center gap-2 text-sm font-medium text-tinta">
                  Pedido {p.codigo}
                  <Badge tom="neutro">{ROTULO_ORIGEM[p.origem]}</Badge>
                  {p.status === 'cancelado' && <Badge tom="neutro">Cancelado</Badge>}
                  {p.fora_da_area && p.status !== 'cancelado' && <Badge tom="atencao">Fora da área</Badge>}
                </span>
                {(lojaPorParada || lojaNome || p.cliente_nome) && (
                  <span className="truncate text-xs text-tinta-2">{[lojaPorParada ? p.loja_nome : lojaNome, p.cliente_nome].filter(Boolean).join(' · ')}</span>
                )}
                <span className="truncate text-xs text-tinta-2">
                  {[p.endereco.resumo, p.endereco.bairro].filter(Boolean).join(' · ') || 'Endereço não informado'}
                </span>
                <span className="text-xs font-medium text-tinta">
                  {textoPagamento(p, formatarCentavos)}
                  {trocoALevar(p) != null && (
                    <span className="font-bold text-ambar"> (levar {formatarCentavos(trocoALevar(p)!)} de troco)</span>
                  )}
                  <span className="font-normal text-tinta-2"> · Total {formatarCentavos(p.total_centavos)}</span>
                </span>
              </span>
              <span className="tabular hidden flex-none text-xs text-tinta-2 sm:block">
                {formatarCentavos(p.valor_motoboy_centavos)}
              </span>
              {editavel && (
                <span className="flex flex-none items-center">
                  <BotaoIcone rotulo={`Subir pedido ${p.codigo}`} desabilitado={ocupado || i === 0} aoClicar={() => mover(i, -1)}>
                    <ArrowUp className="size-4" aria-hidden />
                  </BotaoIcone>
                  <BotaoIcone
                    rotulo={`Descer pedido ${p.codigo}`}
                    desabilitado={ocupado || i === paradas.length - 1}
                    aoClicar={() => mover(i, 1)}
                  >
                    <ArrowDown className="size-4" aria-hidden />
                  </BotaoIcone>
                  <BotaoIcone rotulo={`Tirar pedido ${p.codigo} da corrida`} desabilitado={ocupado} aoClicar={() => tirar(p.pedido_id)}>
                    <X className="size-4" aria-hidden />
                  </BotaoIcone>
                </span>
              )}
            </li>
          ))}
        </ol>
      )}

      {erro && <Banner tom="erro">{erro}</Banner>}

      {editavel && (
        <div className="flex flex-wrap gap-2">
          <Button
            loading={acao.isPending && acao.variables?.acao === 'despachar'}
            disabled={ocupado || paradas.length === 0 || corrida.motoboy_id == null}
            onClick={() => (paradasSemTaxa.length > 0 ? setConfirmarForaDaArea(true) : executar('despachar'))}
          >
            Despachar
          </Button>
          <Button variante="ghost" disabled={ocupado} onClick={() => setConfirmarCancelar(true)}>
            Cancelar corrida
          </Button>
        </div>
      )}
      {estado === 'despachada' && (
        <div className="flex flex-wrap gap-2">
          <Button loading={acao.isPending} disabled={ocupado} onClick={() => executar('concluir')}>
            Concluir corrida
          </Button>
          <p className="basis-full text-xs text-tinta-2">
            Ao concluir, os pedidos da corrida ficam como entregues e o motoboy fica livre.
          </p>
        </div>
      )}

      <ConfirmDialog
        aberto={confirmarForaDaArea}
        titulo="Entrega fora da área e sem taxa"
        textoConfirmar="Despachar mesmo assim"
        textoCancelar="Voltar"
        carregando={acao.isPending}
        onConfirmar={() => executar('despachar', true)}
        onCancelar={() => setConfirmarForaDaArea(false)}
      >
        {paradasSemTaxa.length === 1 ? 'O pedido' : 'Os pedidos'} {paradasSemTaxa.map((p) => p.codigo).join(', ')}{' '}
        {paradasSemTaxa.length === 1 ? 'está' : 'estão'} fora da área de entrega e com taxa de R$ 0,00. Combine a taxa
        com o cliente antes de sair, ou despache mesmo assim.
      </ConfirmDialog>

      <ConfirmDialog
        aberto={confirmarCancelar}
        titulo="Cancelar corrida?"
        textoConfirmar="Cancelar corrida"
        textoCancelar="Manter"
        variante="destructive"
        carregando={acao.isPending}
        onConfirmar={() => executar('cancelar')}
        onCancelar={() => setConfirmarCancelar(false)}
      >
        Os pedidos voltam para a lista de prontos e podem entrar em outra corrida.
      </ConfirmDialog>
    </Card>
  )
}

function BotaoIcone({
  rotulo,
  desabilitado,
  aoClicar,
  children,
}: {
  rotulo: string
  desabilitado: boolean
  aoClicar: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={rotulo}
      title={rotulo}
      disabled={desabilitado}
      onClick={aoClicar}
      className="inline-flex size-11 items-center justify-center rounded-pill text-tinta-2 hover:bg-papel-2 hover:text-tinta focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-salvia disabled:cursor-not-allowed disabled:opacity-30 sm:size-9"
    >
      {children}
    </button>
  )
}
