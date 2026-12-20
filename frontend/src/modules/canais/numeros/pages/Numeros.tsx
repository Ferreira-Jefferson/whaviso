// /numeros: numeros de WhatsApp (Meta Cloud API) conectados a loja ativa. Lista com status,
// pausar/reativar/reconectar/remover e o fluxo de conectar um numero novo (Embedded Signup,
// por credenciais, sem QR). Estados loading/empty/error; mobile-first. Rota 'numeros' (config).
import { useState } from 'react'
import { Plus, Smartphone } from 'lucide-react'
import { Banner, Button, ConfirmDialog, EmptyState, ErrorState, PageHeader, Skeleton, useToast } from '@/shared/ui'
import { mensagemDeErro } from '@/shared/api_client'
import { useEmbeddedSignup } from '@/shared/meta_signup'
import { useTituloComLoja } from '@/shared/tenant'
import {
  useConectarNumero,
  useMudarStatusNumero,
  useNumeros,
  useReconectarNumero,
  type NumeroSaida,
} from '../api'
import { usePodeNaLojaAtiva } from '../../api'
import { CardNumero } from '../components/CardNumero'
import { ConectarNumeroDialog, type ModoConexao } from '../components/ConectarNumeroDialog'

export default function Numeros() {
  const lista = useNumeros()
  const titulo = useTituloComLoja('Números')
  // Conectar e reconectar são só do dono (a api devolve 403 para a gerente): a tela nem oferece.
  const permissaoConectar = usePodeNaLojaAtiva('numeros_whatsapp:conectar')
  const podeConectar = permissaoConectar === true
  const conectar = useConectarNumero()
  const reconectar = useReconectarNumero()
  const mudarStatus = useMudarStatusNumero()
  // Sem a janela da Meta (VITE_META_* faltando) o dono cola código e IDs: o texto tem que dizer isso.
  const { disponivel: janelaMeta } = useEmbeddedSignup()
  const { mostrarToast } = useToast()

  // Dialog de conectar/reconectar: modo + id alvo (reconectar) + erro inline.
  const [modo, setModo] = useState<ModoConexao | null>(null)
  const [alvoReconectar, setAlvoReconectar] = useState<string | null>(null)
  const [erroDialog, setErroDialog] = useState<string | null>(null)
  // Confirmacao de remocao (pessimista).
  const [aRemover, setARemover] = useState<NumeroSaida | null>(null)

  const salvandoConexao = conectar.isPending || reconectar.isPending

  function abrirConectar() {
    setErroDialog(null)
    setAlvoReconectar(null)
    setModo('conectar')
  }

  function abrirReconectar(numero: NumeroSaida) {
    setErroDialog(null)
    setAlvoReconectar(numero.id)
    setModo('reconectar')
  }

  function fecharDialog() {
    setModo(null)
    setAlvoReconectar(null)
    setErroDialog(null)
  }

  function confirmarConexao(dados: { codigo: string; redirect_uri?: string; phone_number_id?: string; waba_id?: string }) {
    setErroDialog(null)
    if (modo === 'reconectar' && alvoReconectar) {
      reconectar.mutate(
        { id: alvoReconectar, codigo: dados.codigo, redirect_uri: dados.redirect_uri },
        {
          onSuccess: () => {
            fecharDialog()
            mostrarToast('Número reconectado.')
          },
          onError: (e) => setErroDialog(mensagemDeErro(e, 'reconectar o número')),
        },
      )
      return
    }
    conectar.mutate(
      { codigo: dados.codigo, redirect_uri: dados.redirect_uri, phone_number_id: dados.phone_number_id, waba_id: dados.waba_id },
      {
        onSuccess: () => {
          fecharDialog()
          mostrarToast('Número conectado.')
        },
        onError: (e) => setErroDialog(mensagemDeErro(e, 'conectar o número')),
      },
    )
  }

  function alterarStatus(numero: NumeroSaida, acao: 'pausar' | 'reativar', sucesso: string) {
    mudarStatus.mutate(
      { id: numero.id, acao },
      {
        onSuccess: () => mostrarToast(sucesso),
        onError: (e) =>
          mostrarToast(mensagemDeErro(e, 'atualizar o número'), { tom: 'erro' }),
      },
    )
  }

  function confirmarRemocao() {
    const numero = aRemover
    if (!numero) return
    mudarStatus.mutate(
      { id: numero.id, acao: 'remover' },
      {
        onSuccess: () => {
          setARemover(null)
          mostrarToast('Número removido.')
        },
        onError: (e) =>
          mostrarToast(mensagemDeErro(e, 'remover o número'), { tom: 'erro' }),
      },
    )
  }

  const numeros = lista.data?.numeros ?? []
  const idOcupado = mudarStatus.isPending ? (mudarStatus.variables?.id ?? null) : null

  return (
    <div className="animate-rise">
      <PageHeader
        titulo={titulo}
        descricao="Números de WhatsApp conectados à sua loja."
        acoes={
          numeros.length > 0 && podeConectar ? (
            <Button variante="primary" onClick={abrirConectar}>
              <Plus strokeWidth={1.75} className="size-4" aria-hidden />
              Conectar número
            </Button>
          ) : undefined
        }
      />

      {permissaoConectar === false && (
        <Banner tom="info" className="mb-5">
          Só o dono da conta conecta ou reconecta o número de WhatsApp. Pausar e reativar continuam com você. Peça ao dono
          para conectar o número.
        </Banner>
      )}

      {lista.isPending && (
        <div className="grid gap-4 md:grid-cols-2" aria-busy="true" aria-label="Carregando números">
          {[0, 1].map((i) => (
            <div key={i} className="flex flex-col gap-4 rounded-card border border-linha bg-cartao p-5">
              <div className="flex items-start gap-3">
                <Skeleton className="size-10 flex-none rounded-full" />
                <div className="flex flex-col gap-2">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-3 w-28" />
                </div>
              </div>
              <Skeleton className="h-px w-full" />
              <Skeleton className="h-9 w-full" />
            </div>
          ))}
        </div>
      )}

      {lista.isError && <ErrorState aoTentarDeNovo={() => void lista.refetch()} />}

      {lista.isSuccess && numeros.length === 0 && (
        <EmptyState
          icone={<Smartphone className="size-7" aria-hidden />}
          titulo="Nenhum número conectado"
          descricao={
            podeConectar
              ? janelaMeta
                ? 'Ligue o WhatsApp da loja para enviar e receber mensagens pelo Whaviso. Uma janela da Meta, a empresa do WhatsApp, abre para você escolher o número. Não precisa de QR code.'
                : 'Ligue o WhatsApp da loja para enviar e receber mensagens pelo Whaviso. Você vai colar três dados da Meta, a empresa do WhatsApp: um código e dois IDs. A próxima tela mostra onde achar cada um. Não precisa de QR code.'
              : 'O dono da conta precisa ligar o WhatsApp da loja. Peça a ele para conectar o número.'
          }
          acao={
            podeConectar ? (
              <Button variante="primary" onClick={abrirConectar}>
                <Plus strokeWidth={1.75} className="size-4" aria-hidden />
                Conectar número
              </Button>
            ) : undefined
          }
        />
      )}

      {lista.isSuccess && numeros.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2">
          {numeros.map((numero) => (
            <CardNumero
              key={numero.id}
              numero={numero}
              ocupado={idOcupado === numero.id}
              onPausar={() => alterarStatus(numero, 'pausar', 'Número pausado.')}
              onReativar={() => alterarStatus(numero, 'reativar', 'Número reativado.')}
              onReconectar={podeConectar ? () => abrirReconectar(numero) : undefined}
              onRemover={() => setARemover(numero)}
            />
          ))}
        </div>
      )}

      <ConectarNumeroDialog
        aberto={modo != null}
        modo={modo ?? 'conectar'}
        carregando={salvandoConexao}
        erro={erroDialog}
        onConfirmar={confirmarConexao}
        onFechar={fecharDialog}
      />

      <ConfirmDialog
        aberto={aRemover != null}
        titulo="Remover número?"
        variante="destructive"
        textoConfirmar="Remover"
        textoCancelar="Voltar"
        carregando={mudarStatus.isPending && mudarStatus.variables?.acao === 'remover'}
        onConfirmar={confirmarRemocao}
        onCancelar={() => setARemover(null)}
      >
        Este número para de enviar e receber mensagens pela loja. Você pode conectar outro quando quiser.
      </ConfirmDialog>
    </div>
  )
}
