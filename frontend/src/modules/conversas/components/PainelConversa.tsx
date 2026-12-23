import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowLeft, CircleCheck, Clock, PackageCheck, Undo2 } from 'lucide-react'
import type { ConversaDetalheSaida } from '@/shared/contracts/_generated/conversas'
import { ApiError } from '@/shared/api_client'
import { AlertaClienteSuspeito, Avatar, Badge, BotaoIcone, Button, CarregarMais, cn, ConfirmDialog, ErrorState, SeloSuspeito, Spinner, useToast } from '@/shared/ui'
import { formatarData } from '@/shared/format'
import { useRealtime } from '@/shared/realtime'
import {
  useConversa,
  useDevolver,
  useEncerrar,
  useEnviarMensagem,
  useMensagens,
  mensagensEmOrdem,
} from '../api'
import { mostrarRotuloAutor, ROTULO_STATUS, TOM_STATUS } from '../estados'
import { Composer } from './Composer'
import { Mensagem } from './Mensagem'

/** A conversa pode ser assumida por um humano: automacao, aguardando, ou humano sem dono. */
function podeAssumir(d: ConversaDetalheSaida): boolean {
  if (d.status === 'ia' || d.status === 'aguardando') return true
  return d.status === 'humano' && !d.tem_atendente
}

/** Eu sou o atendente responsavel por esta conversa (posso responder e devolver). */
function minhaConversa(d: ConversaDetalheSaida): boolean {
  return d.status === 'humano' && d.atendido_por_mim
}

interface Props {
  conversaId: string
  aoVoltar: () => void
  className?: string
}

/** Painel da conversa selecionada: cabecalho, historico ao vivo e caixa de resposta. */
export function PainelConversa({ conversaId, aoVoltar, className }: Props) {
  const detalhe = useConversa(conversaId)
  const mensagens = useMensagens(conversaId)
  const enviar = useEnviarMensagem(conversaId)
  const encerrar = useEncerrar()
  const devolver = useDevolver()
  const { mostrarToast } = useToast()
  const [confirmarEncerrar, setConfirmarEncerrar] = useState(false)

  const lista = mensagensEmOrdem(mensagens.data?.pages)
  const scrollRef = useRef<HTMLDivElement>(null)
  const ultimaId = lista[lista.length - 1]?.id ?? null

  // Rola para o fim quando chega mensagem nova ou ao abrir a conversa.
  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [ultimaId, conversaId])

  // Evento ao vivo desta conversa: a invalidacao de ['conversas'] ja recarrega; aqui so avisamos.
  useRealtime(
    'conversa.mensagem',
    useCallback(
      (e) => {
        if (e.payload['conversa_id'] !== conversaId) return
        const el = scrollRef.current
        if (el) el.scrollTop = el.scrollHeight
      },
      [conversaId],
    ),
  )

  const d = detalhe.data

  const aoEnviar = useCallback(
    (texto: string) => {
      // UUID por submissao (reusado em retry): idempotencia de request contra o duplo envio.
      enviar.mutate(
        { texto, chaveIdempotencia: crypto.randomUUID() },
        {
          onError: (err) =>
            mostrarToast(err instanceof ApiError ? err.message : 'Não foi possível enviar a mensagem.', { tom: 'erro' }),
        },
      )
    },
    [enviar, mostrarToast],
  )

  const aoEncerrar = useCallback(() => {
    encerrar.mutate(conversaId, {
      onSuccess: () => {
        setConfirmarEncerrar(false)
        mostrarToast('Atendimento encerrado.', { tom: 'sucesso' })
      },
      onError: (err) =>
        mostrarToast(err instanceof ApiError ? err.message : 'Não foi possível encerrar.', { tom: 'erro' }),
    })
  }, [encerrar, conversaId, mostrarToast])

  const aoDevolver = useCallback(() => {
    devolver.mutate(conversaId, {
      onSuccess: () => mostrarToast('Atendimento devolvido para a automação.', { tom: 'sucesso' }),
      onError: (err) =>
        mostrarToast(err instanceof ApiError ? err.message : 'Não foi possível devolver o atendimento.', { tom: 'erro' }),
    })
  }, [devolver, conversaId, mostrarToast])

  return (
    <section aria-label="Conversa" className={cn('flex min-h-0 min-w-0 flex-col bg-papel-2', className)}>
      <Cabecalho
        d={d}
        carregando={detalhe.isPending}
        aoVoltar={aoVoltar}
        aoEncerrar={() => setConfirmarEncerrar(true)}
        encerrando={encerrar.isPending}
        aoDevolver={aoDevolver}
        devolvendo={devolver.isPending}
      />
      {d?.cliente_suspeito && (
        <AlertaClienteSuspeito motivo={d.cliente_suspeito_motivo} className="mx-3 mt-2 flex-none" />
      )}

      <div ref={scrollRef} className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto px-3 py-4 sm:px-4">
        {mensagens.isPending && (
          <div className="flex h-full items-center justify-center" aria-busy="true">
            <Spinner className="size-6 text-salvia" />
          </div>
        )}
        {mensagens.isError && <ErrorState aoTentarDeNovo={() => void mensagens.refetch()} />}

        {mensagens.isSuccess && (
          <>
            <CarregarMais
              temMais={mensagens.hasNextPage}
              carregando={mensagens.isFetchingNextPage}
              aoCarregar={() => void mensagens.fetchNextPage()}
              rotulo="Ver mensagens anteriores"
              tamanho="sm"
              className="mb-3"
            />
            {lista.length === 0 ? (
              <p className="py-10 text-center text-sm text-tinta-2">Nenhuma mensagem nesta conversa ainda.</p>
            ) : (
              <div className="space-y-1.5">
                {lista.map((m, i) => {
                  const anterior = i > 0 ? lista[i - 1] : undefined
                  return <Mensagem key={m.id} mensagem={m} mostrarAutor={mostrarRotuloAutor(anterior, m)} />
                })}
              </div>
            )}
          </>
        )}
      </div>

      {d && <Composer aoEnviar={aoEnviar} enviando={enviar.isPending} bloqueio={motivoBloqueio(d)} dica={podeAssumir(d) ? 'Ao enviar, você assume o atendimento desta conversa.' : null} />}

      <ConfirmDialog
        aberto={confirmarEncerrar}
        titulo="Encerrar atendimento?"
        variante="destructive"
        textoConfirmar="Encerrar"
        carregando={encerrar.isPending}
        onConfirmar={aoEncerrar}
        onCancelar={() => setConfirmarEncerrar(false)}
      >
        A conversa sai da fila de atendimento. O cliente ainda pode escrever de novo e abrir uma nova conversa.
      </ConfirmDialog>
    </section>
  )
}

/**
 * Por que a caixa de resposta esta bloqueada (ou null se da para responder).
 * Responde quem ja atende a conversa ou quem pode assumi-la (ia, aguardando, humano sem dono):
 * o 1o envio assume. Bloqueia se outro atendente tem a conversa, se a janela de 24h fechou
 * ou se o numero esta fora. Espelhamos os 409/403 da api (janela_fechada, numero_indisponivel,
 * nao_e_o_atendente) antes de habilitar.
 */
function motivoBloqueio(d: ConversaDetalheSaida): string | null {
  if (d.status === 'encerrada') return 'Esta conversa foi encerrada.'
  // O 1o envio assume a conversa (a api assume e envia na mesma transacao): nao ha botao de assumir.
  if (!podeAssumir(d) && !minhaConversa(d)) return 'Esta conversa está com outro atendente.'
  if (d.numero_whatsapp.status !== 'conectado') return 'O número de WhatsApp desta loja está indisponível no momento.'
  if (!d.janela_aberta) return 'A janela de 24h está fechada. O cliente precisa escrever de novo para liberar a resposta livre.'
  return null
}

interface CabProps {
  d: ConversaDetalheSaida | undefined
  carregando: boolean
  aoVoltar: () => void
  aoEncerrar: () => void
  encerrando: boolean
  aoDevolver: () => void
  devolvendo: boolean
}

function Cabecalho({ d, carregando, aoVoltar, aoEncerrar, encerrando, aoDevolver, devolvendo }: CabProps) {
  const nome = d ? (d.cliente.nome ?? d.cliente.rotulo) : carregando ? 'Carregando…' : 'Conversa'
  return (
    <header className="flex flex-none flex-wrap items-center gap-x-3 gap-y-2 border-b border-linha bg-cartao px-3 py-2.5">
      <BotaoIcone rotulo="Voltar para a lista" onClick={aoVoltar} className="md:hidden">
        <ArrowLeft className="size-5" aria-hidden />
      </BotaoIcone>

      {d && <Avatar nome={nome} />}

      <div className="min-w-0 flex-1 basis-40">
        <p className="flex items-center gap-2 font-bold text-tinta">
          <span className="truncate">{nome}</span>
          {d?.cliente_suspeito && <SeloSuspeito className="flex-none" />}
        </p>
        {d && (
          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-mini">
            <Badge tom={TOM_STATUS[d.status]} className="px-2 text-mini">
              {ROTULO_STATUS[d.status]}
            </Badge>
            {d.status !== 'encerrada' && (
              <span className={cn('inline-flex items-center gap-1 text-tinta-2', !d.janela_aberta && 'text-barro-texto')}>
                <Clock className="size-3" aria-hidden />
                {d.janela_aberta ? 'Janela de 24h aberta' : 'Janela de 24h fechada'}
              </span>
            )}
            {d.pedido_ligado && (
              <span className="inline-flex items-center gap-1 text-tinta-2">
                <PackageCheck className="size-3" aria-hidden />
                Pedido {d.pedido_ligado.codigo}
              </span>
            )}
          </div>
        )}
      </div>

      {d && minhaConversa(d) && (
        <Button type="button" variante="secondary" tamanho="sm" loading={devolvendo} onClick={aoDevolver}>
          {!devolvendo && <Undo2 className="size-4" aria-hidden />}
          Devolver
        </Button>
      )}

      {d && d.status !== 'encerrada' && (
        <Button type="button" variante="secondary" tamanho="sm" loading={encerrando} onClick={aoEncerrar}>
          {!encerrando && <CircleCheck className="size-4" aria-hidden />}
          Encerrar
        </Button>
      )}

      {d?.status === 'encerrada' && d.atualizado_em && (
        <span className="hidden flex-none text-mini text-tinta-2 sm:inline">Encerrada em {formatarData(d.atualizado_em)}</span>
      )}
    </header>
  )
}
