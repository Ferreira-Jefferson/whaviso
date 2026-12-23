// Painel do chamado selecionado (lado da loja): cabecalho com status, o fio de mensagens e a caixa
// de resposta. Quem fechou (resolvido) nao responde mais; abrir de novo = abrir outro chamado.
import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, CircleCheck } from 'lucide-react'
import { ApiError } from '@/shared/api_client'
import {
  Badge,
  Banner,
  BolhaMensagem,
  BotaoIcone,
  Button,
  CampoMensagem,
  cn,
  ConfirmDialog,
  ErrorState,
  Spinner,
  useToast,
} from '@/shared/ui'
import { formatarDataHora, formatarHora } from '@/shared/format'
import type { ChamadoMensagem } from '@/shared/contracts/_generated/suporte'
import { useChamado, useConcederAcesso, useEnviarMensagem, useResolverChamado } from '../api'
import { ROTULO_STATUS, TOM_STATUS } from '../rotulos'

const MENSAGEM_MAX = 4000

interface Props {
  chamadoId: string
  aoVoltar: () => void
  className?: string
}

export function PainelChamado({ chamadoId, aoVoltar, className }: Props) {
  const ficha = useChamado(chamadoId)
  const enviar = useEnviarMensagem(chamadoId)
  const resolver = useResolverChamado()
  const conceder = useConcederAcesso()
  const { mostrarToast } = useToast()
  const [confirmarResolver, setConfirmarResolver] = useState(false)

  const scrollRef = useRef<HTMLDivElement>(null)
  const mensagens = ficha.data?.mensagens ?? []
  const ultimaId = mensagens[mensagens.length - 1]?.id ?? null
  const chamado = ficha.data?.chamado
  const resolvido = chamado?.status === 'resolvido'

  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [ultimaId, chamadoId])

  function aoEnviar(texto: string) {
    enviar.mutate(
      { texto },
      {
        onError: (e) =>
          mostrarToast(e instanceof ApiError ? e.message : 'Não foi possível enviar a mensagem.', { tom: 'erro' }),
      },
    )
  }

  /** Concede 1 dia de acesso à equipe, ligado a este chamado. O consentimento é só do dono. */
  function aoPermitirAcesso() {
    conceder.mutate(
      { duracao_horas: 24, chamado_id: chamadoId },
      {
        onSuccess: () => mostrarToast('Acesso permitido por 1 dia. Ele expira sozinho.', { tom: 'sucesso' }),
        onError: (e) =>
          mostrarToast(e instanceof ApiError ? e.message : 'Não foi possível permitir o acesso.', { tom: 'erro' }),
      },
    )
  }

  function aoResolver() {
    resolver.mutate(chamadoId, {
      onSuccess: () => {
        setConfirmarResolver(false)
        mostrarToast('Chamado marcado como resolvido.', { tom: 'sucesso' })
      },
      onError: (e) =>
        mostrarToast(e instanceof ApiError ? e.message : 'Não foi possível resolver o chamado.', { tom: 'erro' }),
    })
  }

  return (
    <section aria-label="Chamado" className={cn('@container flex min-h-0 min-w-0 flex-col bg-papel-2', className)}>
      <header className="flex flex-none flex-wrap items-center gap-3 border-b border-linha bg-cartao px-3 py-2.5">
        <BotaoIcone rotulo="Voltar para a lista" onClick={aoVoltar} className="md:hidden">
          <ArrowLeft className="size-5" aria-hidden />
        </BotaoIcone>
        <div className="min-w-0 grow basis-48">
          <p className="line-clamp-2 break-words font-bold text-tinta">{chamado?.assunto ?? (ficha.isPending ? 'Carregando…' : 'Chamado')}</p>
          {chamado && (
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-mini text-tinta-2">
              <Badge tom={TOM_STATUS[chamado.status]}>{ROTULO_STATUS[chamado.status]}</Badge>
              <span>Aberto em {formatarDataHora(chamado.criado_em)}</span>
            </div>
          )}
        </div>
        {chamado && !resolvido && (
          <Button
            variante="secondary"
            tamanho="sm"
            className="ml-auto flex-none"
            loading={resolver.isPending}
            onClick={() => setConfirmarResolver(true)}
          >
            {!resolver.isPending && <CircleCheck className="size-4" aria-hidden />}
            Marcar resolvido
          </Button>
        )}
      </header>

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        {ficha.isPending && (
          <div className="flex h-full items-center justify-center" aria-busy="true">
            <Spinner className="size-6 text-salvia" />
          </div>
        )}
        {ficha.isError && <ErrorState aoTentarDeNovo={() => void ficha.refetch()} />}

        {ficha.isSuccess && (
          mensagens.length === 0 ? (
            <p className="py-10 text-center text-sm text-tinta-2">Nenhuma mensagem neste chamado ainda.</p>
          ) : (
            <div className="space-y-1.5">
              {mensagens.map((m) => (
                <Mensagem key={m.id} mensagem={m} />
              ))}
            </div>
          )
        )}
      </div>

      {chamado && !resolvido && ficha.data?.acesso_pedido_em && (
        <div className="flex-none border-t border-linha bg-cartao px-4 py-3">
          <Banner tom="atencao">
            A equipe Whaviso pediu acesso ao conteúdo da loja para atender este chamado. Você decide: o acesso vale por 1
            dia, expira sozinho e você pode encerrar antes.
          </Banner>
          <Button className="mt-3" loading={conceder.isPending} onClick={aoPermitirAcesso}>
            Permitir acesso por 1 dia
          </Button>
        </div>
      )}

      {chamado && (
        resolvido ? (
          <div className="flex-none border-t border-linha bg-papel-2 px-4 py-3">
            <p className="text-miudo text-tinta-2">
              Este chamado foi resolvido. Se precisar de mais ajuda, abra um novo chamado.
            </p>
          </div>
        ) : (
          <CampoMensagem
            rotulo="Mensagem para a equipe Whaviso"
            maximo={MENSAGEM_MAX}
            aoEnviar={aoEnviar}
            enviando={enviar.isPending}
          />
        )
      )}

      <ConfirmDialog
        aberto={confirmarResolver}
        titulo="Marcar como resolvido?"
        textoConfirmar="Marcar resolvido"
        carregando={resolver.isPending}
        onConfirmar={aoResolver}
        onCancelar={() => setConfirmarResolver(false)}
      >
        O chamado é encerrado. Você pode abrir um novo chamado quando precisar.
      </ConfirmDialog>
    </section>
  )
}

/** Uma bolha: a loja sai pela direita; a equipe Whaviso entra pela esquerda. */
function Mensagem({ mensagem }: { mensagem: ChamadoMensagem }) {
  const daLoja = mensagem.autor_tipo === 'loja'
  return (
    <BolhaMensagem
      lado={daLoja ? 'direita' : 'esquerda'}
      autor={daLoja ? 'Você' : 'Equipe Whaviso'}
      hora={formatarHora(mensagem.criado_em)}
    >
      {mensagem.texto}
    </BolhaMensagem>
  )
}
