import { useState } from 'react'
import { LogOut } from 'lucide-react'
import { useSessao } from '@/shared/auth'
import { Button, ConfirmDialog, cn } from '@/shared/ui'

/**
 * Botao de sair: fica no FIM do menu lateral e exige confirmacao num modal, para nao deslogar
 * sem querer com um clique. Não desmonte o pai ao clicar: o modal mora dentro deste componente, e
 * fechar a folha "Mais" do celular levaria o modal junto (cida-r1-p3-sair).
 */
export function BotaoSair({ className }: { className?: string }) {
  const { signOut } = useSessao()
  const [aberto, setAberto] = useState(false)
  const [saindo, setSaindo] = useState(false)
  return (
    <>
      <Button
        type="button"
        variante="ghost"
        onClick={() => setAberto(true)}
        className={cn(
          'min-h-9 justify-start gap-2.5 rounded-input px-3 py-2 text-tinta-2 hover:bg-linha/60 hover:text-tinta pointer-coarse:min-h-11',
          className,
        )}
      >
        <LogOut className="size-5" strokeWidth={1.75} aria-hidden />
        Sair
      </Button>
      {/* So existe no DOM com o modal aberto: fechado, o titulo "Sair da conta?" nao deve aparecer
          como janela na arvore de acessibilidade das demais telas. */}
      {aberto && (
      <ConfirmDialog
        aberto={aberto}
        titulo="Sair da conta?"
        textoConfirmar="Sair"
        textoCancelar="Ficar"
        variante="destructive"
        carregando={saindo}
        onConfirmar={() => {
          setSaindo(true)
          void signOut()
        }}
        onCancelar={() => setAberto(false)}
      >
        Você vai precisar entrar de novo para voltar.
      </ConfirmDialog>
      )}
    </>
  )
}
