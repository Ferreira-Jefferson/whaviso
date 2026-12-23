// Painel do chamado no console: cabecalho + fio de mensagens + caixa de resposta do operador, e o
// bloco de CONSENTIMENTO: mostra se a loja do chamado concedeu acesso assistido ativo. Com acesso
// ativo, libera o VISUALIZADOR READ-ONLY de conversas da loja; sem acesso, orienta a pedir ao
// cliente. Nenhuma acao de escrita sobre conteudo da loja mora aqui (so a resposta ao chamado).
import { useMemo, useState } from 'react'
import { ArrowLeft, Eye, EyeOff, ShieldCheck } from 'lucide-react'
import { ApiError } from '@/shared/api_client'
import {
  AreaErroConsole,
  Badge,
  Banner,
  BolhaMensagem,
  BotaoIcone,
  Button,
  CampoMensagem,
  Card,
  cn,
  Skeleton,
  Spinner,
  useToast,
} from '@/shared/ui'
import { formatarDataHora, formatarHora } from '@/shared/format'
import type { ChamadoMensagem } from '@/shared/contracts/_generated/suporte'
import { useAcessosLoja, useChamado, usePedirAcesso, useResponder } from '../api'
import { SEM_PERMISSAO } from './semPermissao'
import { VisualizadorConversas } from './VisualizadorConversas'
import { ROTULO_STATUS, TOM_STATUS } from '../rotulos'

const MENSAGEM_MAX = 4000

interface Props {
  chamadoId: string
  aoVoltar: () => void
  className?: string
}

export function PainelChamado({ chamadoId, aoVoltar, className }: Props) {
  const ficha = useChamado(chamadoId)
  const responder = useResponder(chamadoId)
  const { mostrarToast } = useToast()
  const [verConversas, setVerConversas] = useState(false)

  const chamado = ficha.data?.chamado
  const mensagens = ficha.data?.mensagens ?? []
  const lojaId = chamado?.loja_id ?? null

  function aoResponder(texto: string) {
    responder.mutate(
      { texto },
      {
        onError: (e) =>
          mostrarToast(e instanceof ApiError ? e.message : 'Não foi possível enviar a resposta.', { tom: 'erro' }),
      },
    )
  }

  return (
    <section aria-label="Chamado" className={cn('flex min-h-0 min-w-0 flex-col bg-papel-2', className)}>
      <header className="flex flex-none items-center gap-3 border-b border-linha bg-cartao px-3 py-2.5">
        <BotaoIcone rotulo="Voltar para a fila" onClick={aoVoltar} className="lg:hidden">
          <ArrowLeft className="size-5" aria-hidden />
        </BotaoIcone>
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold text-tinta">{chamado?.assunto ?? (ficha.isPending ? 'Carregando…' : 'Chamado')}</p>
          {chamado && (
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-mini text-tinta-2">
              <Badge tom={TOM_STATUS[chamado.status]}>{ROTULO_STATUS[chamado.status]}</Badge>
              <span>Aberto em {formatarDataHora(chamado.criado_em)}</span>
            </div>
          )}
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {ficha.isPending && (
          <div className="flex h-full items-center justify-center" aria-busy="true">
            <Spinner className="size-6 text-salvia" />
          </div>
        )}
        {ficha.isError && <AreaErroConsole semPermissao={SEM_PERMISSAO} erro={ficha.error} aoTentarDeNovo={() => void ficha.refetch()} />}

        {ficha.isSuccess && chamado && (
          <div className="flex flex-col gap-4 px-4 py-4">
            <div className="space-y-1.5">
              {mensagens.length === 0 ? (
                <p className="py-6 text-center text-sm text-tinta-2">Nenhuma mensagem neste chamado ainda.</p>
              ) : (
                mensagens.map((m) => <Mensagem key={m.id} mensagem={m} />)
              )}
            </div>

            {lojaId && (
              <ConsentimentoEConversas
                chamadoId={chamadoId}
                acessoPedidoEm={ficha.data?.acesso_pedido_em ?? null}
                lojaId={lojaId}
                verConversas={verConversas}
                aoAlternar={() => setVerConversas((v) => !v)}
              />
            )}
          </div>
        )}
      </div>

      {chamado && (
        <CampoMensagem
          rotulo="Resposta ao chamado"
          placeholder="Responder ao chamado"
          rotuloEnviar="Enviar resposta"
          maximo={MENSAGEM_MAX}
          aoEnviar={aoResponder}
          enviando={responder.isPending}
        />
      )}
    </section>
  )
}

/** Bloco de consentimento + (quando ativo) o visualizador de conversas da loja. */
function ConsentimentoEConversas({
  chamadoId,
  acessoPedidoEm,
  lojaId,
  verConversas,
  aoAlternar,
}: {
  chamadoId: string
  acessoPedidoEm: string | null
  lojaId: string
  verConversas: boolean
  aoAlternar: () => void
}) {
  const acessos = useAcessosLoja(lojaId)
  const pedir = usePedirAcesso(chamadoId)
  const { mostrarToast } = useToast()
  const ativo = useMemo(() => acessos.data?.itens.find((a) => a.ativo) ?? null, [acessos.data])

  return (
    <>
    <Card className="p-4">
      <div className="flex items-start gap-2.5">
        <ShieldCheck strokeWidth={1.75} className="mt-0.5 size-5 flex-none text-salvia" aria-hidden />
        <div className="min-w-0 flex-1">
          <h3 className="font-bold text-tinta">Acesso assistido</h3>

          {acessos.isPending && <Skeleton className="mt-2 h-4 w-48" />}
          {acessos.isError && <AreaErroConsole semPermissao={SEM_PERMISSAO} erro={acessos.error} aoTentarDeNovo={() => void acessos.refetch()} />}

          {acessos.isSuccess && (
            ativo ? (
              <>
                <p className="mt-1 text-sm text-tinta-2">
                  A loja concedeu acesso às conversas até {formatarDataHora(ativo.expira_em)}. A leitura é somente leitura e
                  fica registrada (auditada).
                </p>
                <Button tamanho="sm" onClick={aoAlternar} className="mt-3">
                  {verConversas ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
                  {verConversas ? 'Ocultar conversas' : 'Ver conversas da loja'}
                </Button>
              </>
            ) : (
              <div className="mt-2 flex flex-col items-start gap-3">
                <Banner tom="atencao">
                  {acessoPedidoEm
                    ? `Pedido enviado em ${formatarDataHora(acessoPedidoEm)}. Aguarde o dono da loja permitir o acesso.`
                    : 'Sem acesso assistido ativo. Peça o acesso ao dono da loja para poder ver as conversas.'}
                </Banner>
                {!acessoPedidoEm && (
                  <Button
                    variante="secondary"
                    loading={pedir.isPending}
                    onClick={() =>
                      pedir.mutate(undefined, {
                        onSuccess: () => mostrarToast('Pedido de acesso enviado ao dono da loja.', { tom: 'sucesso' }),
                        onError: (e) =>
                          mostrarToast(e instanceof ApiError ? e.message : 'Não foi possível pedir o acesso.', { tom: 'erro' }),
                      })
                    }
                  >
                    Pedir acesso
                  </Button>
                )}
              </div>
            )
          )}
        </div>
      </div>

    </Card>

    {/* Fora do cartão: o visualizador já tem a própria caixa. */}
    {acessos.isSuccess && ativo && verConversas && <VisualizadorConversas lojaId={lojaId} />}
    </>
  )
}

/** Uma bolha: o operador (equipe) sai pela direita; a loja entra pela esquerda. */
function Mensagem({ mensagem }: { mensagem: ChamadoMensagem }) {
  const doOperador = mensagem.autor_tipo === 'operador'
  return (
    <BolhaMensagem
      lado={doOperador ? 'direita' : 'esquerda'}
      autor={doOperador ? 'Você (equipe)' : 'Loja'}
      hora={formatarHora(mensagem.criado_em)}
    >
      {mensagem.texto}
    </BolhaMensagem>
  )
}
