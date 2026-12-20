// Config de recebimento da loja: como o Pix e recebido (chave propria x intermediado pelo Whaviso)
// e quem paga a taxa de intermediacao (a loja absorve x repassa ao cliente), alem de habilitar
// cartao. O caminho intermediado e por cartao dependem do Whaviso ter o PSP ativado; enquanto nao
// estiver, a cobranca intermediada avisa que ainda nao esta disponivel (a api responde isso).
import { useEffect, useState } from 'react'
import { CreditCard, Landmark, Receipt } from 'lucide-react'
import { ApiError } from '@/shared/api_client'
import { Banner, Button, Card, ErrorState, SegmentedControl, Skeleton, Switch, useToast } from '@/shared/ui'
import { useConfigPagamento, usePodeNaLojaAtiva, useSalvarConfigPagamento, type PagamentoConfig as Config } from '../api'

const PIX_MODO = [
  { value: 'chave_propria', label: 'Minha chave Pix' },
  { value: 'intermediado', label: 'Pelo Whaviso' },
] as const

const ENCARGO = [
  { value: 'absorve', label: 'Eu pago a taxa' },
  { value: 'repassa', label: 'Repasso ao cliente' },
] as const

export function PagamentoConfig() {
  const estado = useConfigPagamento()
  const salvar = useSalvarConfigPagamento()
  const { mostrarToast } = useToast()
  // Só o dono muda o recebimento (a api devolve 403 para a gerente): ela vê, mas os controles ficam desabilitados.
  const somenteLeitura = usePodeNaLojaAtiva('pagamentos:configurar') === false

  const [pixModo, setPixModo] = useState<Config['pix_modo']>('chave_propria')
  const [encargo, setEncargo] = useState<Config['encargo_modo']>('absorve')
  const [cartao, setCartao] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  // Sincroniza o formulario com o que veio do servidor (uma vez por carga).
  useEffect(() => {
    if (!estado.data) return
    setPixModo(estado.data.pix_modo)
    setEncargo(estado.data.encargo_modo)
    setCartao(estado.data.cartao_habilitado)
  }, [estado.data])

  if (estado.isPending) return <Skeleton className="h-64 w-full" />
  if (estado.isError) return <ErrorState aoTentarDeNovo={() => void estado.refetch()} />

  const mudou =
    !!estado.data
    && (pixModo !== estado.data.pix_modo
      || encargo !== estado.data.encargo_modo
      || cartao !== estado.data.cartao_habilitado)

  async function enviar() {
    setErro(null)
    try {
      await salvar.mutateAsync({ pix_modo: pixModo, encargo_modo: encargo, cartao_habilitado: cartao })
      mostrarToast('Configuração de recebimento salva.', { tom: 'sucesso' })
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : 'Não foi possível salvar a configuração.')
    }
  }

  const propria = pixModo === 'chave_propria'

  return (
    <fieldset disabled={somenteLeitura} className="m-0 grid min-w-0 items-start gap-4 border-0 p-0 lg:grid-cols-2">
      {somenteLeitura && (
        <div className="lg:col-span-2">
          <Banner tom="info">
            Só o dono muda a configuração de recebimento. Você pode ver como está, mas não alterar. Se precisar mudar, peça ao dono.
          </Banner>
        </div>
      )}
      <div className="lg:col-span-2">
        <Banner tom={propria ? 'sucesso' : 'info'}>
          {propria
            ? 'Hoje o Pix cai direto na sua chave. Você não paga nenhuma taxa ao Whaviso por ele.'
            : 'Hoje o Whaviso gera o Pix e confirma o pagamento sozinho. Por isso cobra uma taxa em cada pagamento confirmado.'}
        </Banner>
      </div>

      <Card className="flex flex-col gap-3">
        <h2 className="flex items-center gap-2 text-lg text-salvia">
          <Landmark strokeWidth={1.75} className="size-5" aria-hidden />
          Como você recebe o Pix
        </h2>
        <SegmentedControl ariaLabel="Modo de recebimento do Pix" value={pixModo} onChange={setPixModo} options={PIX_MODO} />
        <p className="text-sm text-tinta-2">
          {propria
            ? 'O cliente paga na sua chave Pix e o dinheiro cai na sua conta. Você não paga taxa ao Whaviso. Você confere o pagamento e marca o pedido como pago.'
            : 'O Whaviso cria a cobrança e confirma o pagamento sozinho, sem você conferir. Em troca, cobra uma taxa em cada pagamento confirmado.'}
        </p>
      </Card>

      {!propria && (
        <Card className="flex flex-col gap-3">
          <h2 className="flex items-center gap-2 text-lg text-salvia">
            <Receipt strokeWidth={1.75} className="size-5" aria-hidden />
            Taxa do Whaviso
          </h2>
          <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-tinta-2">
            <li>Quanto: um valor fixo em reais por pagamento. O valor depende do seu plano.</li>
            <li>Quem cobra: o Whaviso, só nos pagamentos que passam por ele.</li>
            <li>Quando: no momento em que o pagamento é confirmado. Sem pagamento, sem taxa.</li>
          </ul>
          <p className="text-sm text-tinta-2">Quem paga essa taxa?</p>
          <SegmentedControl ariaLabel="Quem paga a taxa" value={encargo} onChange={setEncargo} options={ENCARGO} />
          <p className="text-xs text-tinta-2">
            {encargo === 'absorve'
              ? 'Eu pago: a taxa é descontada do que você recebe. O cliente paga só o valor do pedido.'
              : 'O cliente paga: a taxa é somada ao valor do pedido. Você recebe o valor cheio do pedido.'}
          </p>
        </Card>
      )}

      <Card className="flex flex-col gap-3 lg:col-span-2">
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="flex items-center gap-2 text-lg text-salvia">
              <CreditCard strokeWidth={1.75} className="size-5" aria-hidden />
              Cartão
            </h2>
            <p className="text-sm text-tinta-2">
              {cartao
                ? 'Ligado: o cliente pode pagar no cartão. O Whaviso processa o pagamento e cobra a taxa dele em cada venda. A operadora do cartão também cobra a taxa dela, paga por você.'
                : 'Desligado: o cliente não paga no cartão pelo Whaviso e você não paga nenhuma taxa de cartão. Ligue para aceitar cartão. Aí o Whaviso cobra a taxa dele em cada venda no cartão.'}
            </p>
          </div>
          <Switch ligado={cartao} onMudar={setCartao} rotulo="Aceitar cartão" />
        </div>
      </Card>

      <div className="flex flex-col gap-3 lg:col-span-2">
        {erro && <Banner tom="erro">{erro}</Banner>}
        {!somenteLeitura && (
          <Button
            onClick={() => void enviar()}
            loading={salvar.isPending}
            disabled={!mudou}
            className="max-md:w-full md:self-start"
          >
            Salvar configuração
          </Button>
        )}
      </div>
    </fieldset>
  )
}
