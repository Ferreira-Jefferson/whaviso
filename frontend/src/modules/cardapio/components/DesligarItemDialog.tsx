// Ao desligar um item, a equipe escolhe até quando: "Acabou hoje" (volta sozinho amanhã) é a opção padrão.
import { Button, Dialog } from '@/shared/ui'
import { AvisoSoDestaLoja } from '@/shared/trazer_de_loja'

export type ModoDesligar = 'hoje' | 'ate_religar'

interface Props {
  aberto: boolean
  nome: string
  carregando?: boolean
  onEscolher: (modo: ModoDesligar) => void
  onCancelar: () => void
}

export function DesligarItemDialog({ aberto, nome, carregando = false, onEscolher, onCancelar }: Props) {
  return (
    <Dialog
      aberto={aberto}
      onFechar={onCancelar}
      titulo={`Desligar ${nome}`}
      className="max-w-md"
      acoes={
        <>
          <div data-guia="cardapio.desligar-opcoes" className="grid gap-2 rounded-card">
            <Button type="button" className="w-full" loading={carregando} onClick={() => onEscolher('hoje')}>
              Acabou hoje
            </Button>
            <Button type="button" variante="secondary" className="w-full" disabled={carregando} onClick={() => onEscolher('ate_religar')}>
              Desligar até eu religar
            </Button>
          </div>
          <Button type="button" variante="ghost" className="w-full" disabled={carregando} onClick={onCancelar}>
            Cancelar
          </Button>
        </>
      }
    >
      <p className="text-sm text-tinta-2">
        &quot;Acabou hoje&quot; tira o item do cardápio até o fim do dia. Amanhã ele volta sozinho, sem ninguém lembrar de ligar.
      </p>
      <AvisoSoDestaLoja />
    </Dialog>
  )
}
