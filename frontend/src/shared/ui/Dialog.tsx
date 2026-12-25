// Dialog / ConfirmDialog: modal acessível via <dialog> nativo.
// Sombra única e difusa (design system seção 1); fecha em Esc/backdrop.
// ConfirmDialog: confirmação pessimista (ex.: encerrar lembretes, risco nº 3).
import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Button } from './Button'
import { cn } from './cn'
import { abrirModal } from './janela_topo'

const FecharCtx = createContext<(() => void) | null>(null)

/** Pedido de fechar da janela atual, com o aviso de descarte se houver mudança. Para o botão Cancelar/Fechar de dentro. */
export function useFecharDialog(): () => void {
  const f = useContext(FecharCtx)
  return f ?? (() => undefined)
}

/**
 * @peca BotaoFecharDialog
 * @use Botão Cancelar ou Fechar dentro de um Dialog, com o aviso de descarte.
 * @nao Fora de um Dialog: Button.
 * @exemplo <BotaoFecharDialog>Cancelar</BotaoFecharDialog>
 */
/** Botão que fecha a janela atual pelo mesmo caminho do Esc (com o aviso de descarte). */
export function BotaoFecharDialog({ children = 'Fechar', variante = 'secondary', disabled }: { children?: ReactNode; variante?: 'secondary' | 'ghost'; disabled?: boolean }) {
  const fechar = useFecharDialog()
  return (
    <Button type="button" variante={variante} disabled={disabled} onClick={fechar}>
      {children}
    </Button>
  )
}

interface DialogProps {
  aberto: boolean
  onFechar: () => void
  titulo: string
  children?: ReactNode
  /** Rodapé de ações; se ausente, nenhum botão é renderizado. */
  acoes?: ReactNode
  className?: string
  /**
   * Há dado digitado e não salvo? Com true (ou a função devolvendo true), Esc, clique fora e o
   * botão Fechar perguntam antes de descartar; sem mudança, fecham direto. Só o "Descartar"
   * chama onFechar. Aceita função para o formulário que guarda o estado num ref.
   */
  alteracaoNaoSalva?: boolean | (() => boolean)
  /** Texto do aviso de descarte. */
  avisoDescarte?: string
  /** Mostra o botão "Fechar" (X) no cabeçalho. Fecha pelo mesmo caminho do Esc. */
  botaoFechar?: boolean
}

/**
 * @peca Dialog
 * @use Janela sobre a tela, para formulário ou detalhe.
 * @nao Só confirmar uma ação: ConfirmDialog.
 * @exemplo <Dialog aberto={aberto} onFechar={fechar} titulo="Novo item">conteúdo</Dialog>
 */
export function Dialog({
  aberto, onFechar, titulo, children, acoes, className, alteracaoNaoSalva, avisoDescarte, botaoFechar,
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const idTitulo = useId()
  const [confirmandoDescarte, setConfirmandoDescarte] = useState(false)
  // Quem tinha o foco antes de abrir.
  const retorno = useRef<HTMLElement | null>(null)
  const abertoAgora = useRef(aberto)
  abertoAgora.current = aberto

  function temAlteracao() {
    return typeof alteracaoNaoSalva === 'function' ? alteracaoNaoSalva() : !!alteracaoNaoSalva
  }
  function pedirFechar() {
    if (temAlteracao()) setConfirmandoDescarte(true)
    else onFechar()
  }
  // O Esc fecha o <dialog> nativo antes da pergunta. Ao continuar editando, reabre o mesmo
  // elemento: os filhos continuam montados e mantêm o que foi digitado.
  function continuarEditando() {
    setConfirmandoDescarte(false)
    const el = ref.current
    if (abertoAgora.current && el && !el.open) abrirModal(el)
  }
  function descartar() {
    setConfirmandoDescarte(false)
    onFechar()
  }

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (aberto && !el.open) {
      retorno.current = document.activeElement as HTMLElement | null
      abrirModal(el)
      // showModal() foca por padrao o PRIMEIRO elemento focavel do dialog, que pode ser o
      // botao de dica (?) de um campo (InfoHint), antes do proprio input: isso abre a dica
      // sozinha ja na abertura. Move o foco pro primeiro controle de verdade, se houver.
      el.querySelector<HTMLElement>('input, textarea, select')?.focus()
    } else if (!aberto && el.open) {
      el.close()
    }
  }, [aberto])

  // A janela montada só enquanto aberta sai da página sem close(): o navegador não devolve o foco.
  useEffect(() => {
    const el = ref.current
    return () => {
      setTimeout(() => {
        const perdido = !el?.isConnected && document.activeElement === document.body
        if (perdido && retorno.current?.isConnected) retorno.current.focus()
      })
    }
  }, [])

  return (
    <>
    <dialog
      ref={ref}
      aria-labelledby={idTitulo}
      // close/cancel sobem pela arvore do React: o <dialog> de uma zona dentro do da loja fechava
      // a loja junto. So reage ao evento do proprio <dialog>.
      onClose={(e) => {
        // Fechar pelo pai (aberto=false) também dispara close: só o fechar do usuário pergunta.
        if (e.target === e.currentTarget && abertoAgora.current) pedirFechar()
      }}
      onCancel={(e) => {
        if (e.target === e.currentTarget && abertoAgora.current) pedirFechar()
      }}
      onClick={(e) => {
        // Clique no backdrop (fora do conteúdo) fecha.
        if (e.target === ref.current) pedirFechar()
      }}
      className={cn(
        'm-auto max-h-[88dvh] w-[calc(100vw-2rem)] max-w-sm overflow-y-auto rounded-card border border-linha bg-cartao p-6',
        'text-tinta shadow-janela backdrop:bg-tinta/30',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <h2 id={idTitulo} className="font-display text-xl font-semibold text-salvia">
          {titulo}
        </h2>
        {botaoFechar && (
          <button
            type="button"
            aria-label="Fechar"
            onClick={pedirFechar}
            className="-mr-2 -mt-1 rounded-full px-2 text-xl leading-none text-tinta-2 hover:text-tinta pointer-coarse:-mr-3 pointer-coarse:-mt-2 pointer-coarse:inline-flex pointer-coarse:size-11 pointer-coarse:shrink-0 pointer-coarse:items-center pointer-coarse:justify-center"
          >
            ×
          </button>
        )}
      </div>
      <FecharCtx.Provider value={pedirFechar}>
        {children && <div className="mt-3 text-sm text-tinta-2">{children}</div>}
        {acoes && <div className="mt-6 flex flex-col gap-2">{acoes}</div>}
      </FecharCtx.Provider>
    </dialog>
    <ConfirmDialog
      aberto={confirmandoDescarte}
      titulo="Descartar o que você digitou?"
      textoConfirmar="Descartar"
      textoCancelar="Continuar editando"
      variante="destructive"
      onConfirmar={descartar}
      onCancelar={continuarEditando}
    >
      {avisoDescarte ?? 'Você mudou algo e não salvou. Se fechar agora, a mudança se perde.'}
    </ConfirmDialog>
    </>
  )
}

// Janela nativa sem aviso de descarte. O ConfirmDialog usa esta, para não pedir confirmação da confirmação.
function JanelaSimples({ aberto, onFechar, titulo, children, acoes }: Pick<DialogProps, 'aberto' | 'onFechar' | 'titulo' | 'children' | 'acoes'>) {
  const ref = useRef<HTMLDialogElement>(null)
  const idTitulo = useId()
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (aberto && !el.open) abrirModal(el)
    else if (!aberto && el.open) el.close()
  }, [aberto])
  return (
    <dialog
      ref={ref}
      aria-labelledby={idTitulo}
      onClose={(e) => {
        if (e.target === e.currentTarget) onFechar()
      }}
      onCancel={(e) => {
        if (e.target === e.currentTarget) onFechar()
      }}
      onClick={(e) => {
        if (e.target === ref.current) onFechar()
      }}
      className="m-auto max-h-[88dvh] w-[calc(100vw-2rem)] max-w-sm overflow-y-auto rounded-card border border-linha bg-cartao p-6 text-tinta shadow-janela backdrop:bg-tinta/30"
    >
      <h2 id={idTitulo} className="font-display text-xl font-semibold text-salvia">
        {titulo}
      </h2>
      {children && <div className="mt-3 text-sm text-tinta-2">{children}</div>}
      {acoes && <div className="mt-6 flex flex-col gap-2">{acoes}</div>}
    </dialog>
  )
}

interface ConfirmDialogProps {
  aberto: boolean
  titulo: string
  children?: ReactNode
  textoConfirmar?: string
  textoCancelar?: string
  variante?: 'primary' | 'destructive'
  carregando?: boolean
  onConfirmar: () => void
  onCancelar: () => void
}

/**
 * @peca ConfirmDialog
 * @use Confirmar uma ação antes de fazer, em especial a que apaga ou cancela. Explicação em `children`, espera em `carregando`, botão em `textoConfirmar`. Não fecha sozinho: quem chama fecha.
 * @nao Ação que dá para desfazer: faça e ofereça Desfazer no useToast.
 * @exemplo <ConfirmDialog aberto={aberto} titulo="Apagar item?" variante="destructive" onConfirmar={apagar} onCancelar={fechar} />
 */
export function ConfirmDialog({
  aberto,
  titulo,
  children,
  textoConfirmar = 'Confirmar',
  textoCancelar = 'Voltar',
  variante = 'primary',
  carregando = false,
  onConfirmar,
  onCancelar,
}: ConfirmDialogProps) {
  return (
    <JanelaSimples
      aberto={aberto}
      onFechar={onCancelar}
      titulo={titulo}
      acoes={
        <>
          <Button
            variante={variante}
            loading={carregando}
            className="w-full"
            onClick={onConfirmar}
          >
            {textoConfirmar}
          </Button>
          <Button
            variante="secondary"
            className="w-full"
            disabled={carregando}
            onClick={onCancelar}
          >
            {textoCancelar}
          </Button>
        </>
      }
    >
      {children}
    </JanelaSimples>
  )
}
