// Dialog de conectar/reconectar um numero de WhatsApp (Meta Cloud API, Embedded Signup).
// Caminho PRINCIPAL: popup oficial da Meta (SDK do Facebook), que devolve code + ids
// automaticamente. Quando o popup nao esta disponivel (ou o dono escolhe), mostra um passo a
// passo numerado para colar o codigo e os dois IDs, com validacao do formato antes de enviar.
//   - modo 'conectar':   code do Embedded Signup + phone_number_id + waba_id (POST /numeros).
//   - modo 'reconectar':  so um novo code para rotacionar o token (POST /numeros/:id/reconectar).
// Segredo: o `codigo` e sensivel (SEC-020) -> autoComplete off, nunca persistido nem exibido
// de volta; o token nunca aparece nesta tela.
import { useEffect, useState } from 'react'
import { Info, PencilLine, ShieldCheck } from 'lucide-react'
import { Banner, Button, Dialog, Field, Input } from '@/shared/ui'
import { ConexaoCanceladaError, useEmbeddedSignup } from '@/shared/meta_signup'
import { useLojaAtiva } from '@/shared/tenant'
import { erroCodigoMeta, erroIdMeta } from '../validacao'

export type ModoConexao = 'conectar' | 'reconectar'

interface ConectarNumeroDialogProps {
  aberto: boolean
  modo: ModoConexao
  carregando: boolean
  erro: string | null
  onConfirmar: (dados: { codigo: string; redirect_uri?: string; phone_number_id?: string; waba_id?: string }) => void
  onFechar: () => void
}

const VAZIO = { codigo: '', phone_number_id: '', waba_id: '' }

const botaoLink =
  'inline-flex items-center gap-1.5 self-start text-sm font-medium text-salvia transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-salvia disabled:cursor-not-allowed disabled:opacity-50'

export function ConectarNumeroDialog({
  aberto,
  modo,
  carregando,
  erro,
  onConfirmar,
  onFechar,
}: ConectarNumeroDialogProps) {
  const { disponivel, carregando: lancandoPopup, lancar, cancelar } = useEmbeddedSignup()
  const loja = useLojaAtiva()
  const [form, setForm] = useState(VAZIO)
  // Sem o popup disponivel, ja comeca no modo manual; com ele, o manual e opcional (recolhido).
  const [manual, setManual] = useState(!disponivel)
  const [erroPopup, setErroPopup] = useState<string | null>(null)
  // Mostra os erros de formato so depois da primeira tentativa de enviar.
  const [tentou, setTentou] = useState(false)

  // Limpa estado sempre que o dialog abre (nao guarda credencial entre usos).
  useEffect(() => {
    if (aberto) {
      setForm(VAZIO)
      setManual(!disponivel)
      setErroPopup(null)
      setTentou(false)
    }
  }, [aberto, modo, disponivel])

  const reconectar = modo === 'reconectar'
  // O botão gira só enquanto a janela da Meta responde ou o envio roda. A janela que não abre, fecha ou
  // demora vira erro (20 s, fechada à mão em 3 s, 3 min) e o botão volta como "Tentar de novo".
  const bloqueado = carregando || lancandoPopup
  const enviando = carregando

  // Cancelar, fechar ou trocar de caminho interrompe a espera da janela da Meta.
  function fechar() {
    cancelar()
    onFechar()
  }
  // Caminho da Meta ativo quando ha popup disponivel e o usuario nao optou pelo manual.
  const viaMeta = disponivel && !manual

  const erroCodigo = erroCodigoMeta(form.codigo)
  const erroPhone = reconectar ? undefined : erroIdMeta(form.phone_number_id, 'ID do número')
  const erroWaba = reconectar ? undefined : erroIdMeta(form.waba_id, 'ID da conta')
  const formularioOk = !erroCodigo && !erroPhone && !erroWaba

  function enviarManual() {
    if (bloqueado) return
    setTentou(true)
    if (!formularioOk) return
    onConfirmar({
      codigo: form.codigo.trim(),
      phone_number_id: form.phone_number_id.trim(),
      waba_id: form.waba_id.trim(),
    })
  }

  async function conectarComMeta() {
    if (bloqueado) return
    setErroPopup(null)
    try {
      const resultado = await lancar()
      // A pagina dispara a mutation (useConectarNumero/useReconectarNumero) via onConfirmar.
      onConfirmar(resultado)
    } catch (e) {
      if (e instanceof ConexaoCanceladaError) return
      setErroPopup(
        e instanceof Error && e.message
          ? e.message
          : 'Não deu para concluir pela Meta. Feche a janela da Meta e tente de novo, ou use o passo a passo manual.',
      )
    }
  }

  // Depois de uma falha da janela da Meta, o botão volta ativo com o rótulo "Tentar de novo".
  const rotuloMeta = erroPopup ? 'Tentar de novo' : reconectar ? 'Reconectar com a Meta' : 'Conectar com a Meta'
  const rotuloManual = reconectar ? 'Reconectar' : 'Conectar'
  const nomeLoja = loja?.nome

  return (
    <Dialog
      aberto={aberto}
      onFechar={enviando ? () => {} : fechar}
      titulo={`${reconectar ? 'Reconectar' : 'Conectar'} número do WhatsApp`}
      className="max-w-lg"
      acoes={
        <>
          {viaMeta ? (
            <Button variante="primary" className="w-full" loading={bloqueado} onClick={() => void conectarComMeta()}>
              {rotuloMeta}
            </Button>
          ) : (
            <Button variante="primary" className="w-full" loading={bloqueado} onClick={enviarManual}>
              {rotuloManual}
            </Button>
          )}
          <Button variante="secondary" className="w-full" disabled={enviando} onClick={fechar}>
            Cancelar
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4 text-left">
        {nomeLoja && (
          <p className="rounded-input border border-linha bg-papel-2 px-3.5 py-2.5 text-sm text-tinta">
            {reconectar ? 'Este número continua na loja ' : 'Este número vai ficar na loja '}
            <strong>{nomeLoja}</strong>.
            {!reconectar && ' Para ligar em outra loja, feche esta janela e troque a loja no topo da tela.'}
          </p>
        )}

        {viaMeta ? (
          <>
            <div className="flex items-start gap-2.5 rounded-input border border-linha bg-papel-2 px-3.5 py-3 text-sm text-tinta-2">
              <Info strokeWidth={1.75} className="mt-0.5 size-4 flex-none text-salvia" aria-hidden />
              <p>
                {reconectar
                  ? 'Toque em "Reconectar com a Meta". Uma janela da Meta, a empresa do WhatsApp, abre para você renovar a conexão. O número continua o mesmo.'
                  : 'Toque em "Conectar com a Meta". Uma janela da Meta, a empresa do WhatsApp, abre. Escolha o número do WhatsApp da loja. É rápido e só precisa ser feito uma vez.'}
              </p>
            </div>

            {lancandoPopup && !erroPopup && (
              <Banner tom="info">
                Aguardando a janela da Meta. Se ela não abrir, toque em Cancelar ou use o passo a passo manual.
              </Banner>
            )}
            {erroPopup && <Banner tom="erro">{erroPopup}</Banner>}
            {erro && <Banner tom="erro">{erro}</Banner>}

            <button
              type="button"
              onClick={() => {
                cancelar()
                setErroPopup(null)
                setManual(true)
              }}
              disabled={enviando}
              className={botaoLink}
            >
              <PencilLine strokeWidth={1.75} className="size-4" aria-hidden />
              Prefiro o passo a passo manual
            </button>
          </>
        ) : (
          <form
            className="flex flex-col gap-4"
            noValidate
            onSubmit={(e) => {
              e.preventDefault()
              enviarManual()
            }}
          >
            <PassoAPasso reconectar={reconectar} />

            <Field
              label="Passo 1: código de autorização"
              erro={tentou ? erroCodigo : undefined}
              dica="Texto longo que a Meta mostra no fim do cadastro do número. Basta copiar e colar. Vale uma vez e não fica guardado."
            >
              <Input
                value={form.codigo}
                onChange={(e) => setForm((f) => ({ ...f, codigo: e.target.value }))}
                placeholder="Cole o texto longo aqui"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                maxLength={2048}
              />
            </Field>

            {!reconectar && (
              <>
                <Field
                  label="Passo 2: ID do número"
                  erro={tentou ? erroPhone : undefined}
                  dica="Fica em Gerenciador do WhatsApp, Telefones, ao lado do número. É um número comprido, não é o telefone."
                >
                  <Input
                    value={form.phone_number_id}
                    onChange={(e) => setForm((f) => ({ ...f, phone_number_id: e.target.value }))}
                    placeholder="Ex.: 109876543210987"
                    autoComplete="off"
                    autoCorrect="off"
                    spellCheck={false}
                    maxLength={200}
                    inputMode="numeric"
                  />
                </Field>

                <Field
                  label="Passo 3: ID da conta do WhatsApp Business"
                  erro={tentou ? erroWaba : undefined}
                  dica="Fica no topo do Gerenciador do WhatsApp, perto do nome da sua conta. Também é um número comprido."
                >
                  <Input
                    value={form.waba_id}
                    onChange={(e) => setForm((f) => ({ ...f, waba_id: e.target.value }))}
                    placeholder="Ex.: 102345678901234"
                    autoComplete="off"
                    autoCorrect="off"
                    spellCheck={false}
                    maxLength={200}
                    inputMode="numeric"
                  />
                </Field>
              </>
            )}

            {erro && <Banner tom="erro">{erro}</Banner>}

            {disponivel && (
              <button
                type="button"
                onClick={() => {
                  setErroPopup(null)
                  setManual(false)
                }}
                disabled={bloqueado}
                className={botaoLink}
              >
                Voltar para a conexão pela janela da Meta
              </button>
            )}

            {/* Submit implicito pelo Enter dentro do form; o botao visivel fica no rodape do Dialog. */}
            <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
          </form>
        )}

        <p className="flex items-start gap-2 text-xs text-tinta-2">
          <ShieldCheck strokeWidth={1.75} className="mt-0.5 size-3.5 flex-none" aria-hidden />
          O código é usado uma vez para fazer a conexão e nunca fica guardado.
        </p>
      </div>
    </Dialog>
  )
}

/** Onde achar cada dado na Meta, em linguagem de dono (sem jargão). */
function PassoAPasso({ reconectar }: { reconectar: boolean }) {
  return (
    <div className="flex flex-col gap-2 rounded-input border border-linha bg-papel-2 px-3.5 py-3 text-sm text-tinta-2">
      <p className="font-medium text-tinta">Como achar cada dado</p>
      <ol className="flex list-decimal flex-col gap-1.5 pl-5">
        <li>
          Abra o <strong>Gerenciador do WhatsApp</strong> da Meta (business.facebook.com) e entre com a conta
          do Facebook que cuida do WhatsApp da loja.
        </li>
        <li>Conclua o cadastro do número. No fim, a Meta mostra um código longo. Copie esse código.</li>
        {!reconectar && (
          <li>
            Na lista de telefones, copie o <strong>ID do número</strong>. Depois copie o{' '}
            <strong>ID da conta</strong>, que aparece no topo da página.
          </li>
        )}
        <li>Cole cada dado no campo certo abaixo e toque em {reconectar ? '"Reconectar"' : '"Conectar"'}.</li>
      </ol>
      <p className="text-xs">
        Está difícil? Toque no (?) ao lado de cada campo, ou peça ajuda ao suporte do Whaviso.
      </p>
    </div>
  )
}
