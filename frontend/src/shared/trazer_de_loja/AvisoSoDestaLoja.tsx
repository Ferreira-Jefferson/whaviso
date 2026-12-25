// Linha para a confirmação de apagar, arquivar ou desativar. Só aparece para quem tem mais de uma loja:
// apagar vale na loja aberta, e a outra loja segue com o cadastro dela.
import { useTenant } from '@/shared/tenant'

export function AvisoSoDestaLoja() {
  const { lojas, lojaAtiva } = useTenant()
  if (lojas.length < 2 || !lojaAtiva) return null
  return (
    <p className="mt-2 text-sm font-medium text-tinta">
      Vale só para a loja {lojaAtiva.nome}. Nas outras lojas nada muda.
    </p>
  )
}
