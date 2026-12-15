// Copiar item (ou a categoria inteira) para outra loja da mesma conta. O servidor recusa loja de
// outra conta; aqui so se oferecem as lojas que o usuario ja enxerga. Item que ja existe no destino
// e pulado, entao copiar duas vezes nao duplica.
import { useEffect, useState } from 'react'
import { ApiError } from '@/shared/api_client'
import { Banner, Button, Dialog, Field, Select } from '@/shared/ui'
import { useTenant } from '@/shared/tenant'
import { useCopiarItens } from '../api'

interface Props {
  aberto: boolean
  /** Ids dos itens a copiar e o texto que os descreve ("X-Burger", "categoria Lanches"). */
  itemIds: readonly string[]
  rotulo: string
  onFechar: () => void
}

export function CopiarItensDialog({ aberto, itemIds, rotulo, onFechar }: Props) {
  const { lojas, lojaAtiva } = useTenant()
  const copiar = useCopiarItens()
  const destinos = lojas.filter((l) => l.id !== lojaAtiva?.id && l.ativo !== false)
  const [destino, setDestino] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [resultado, setResultado] = useState<string | null>(null)

  useEffect(() => {
    if (!aberto) return
    setDestino(destinos[0]?.id ?? '')
    setErro(null)
    setResultado(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto])

  async function confirmar() {
    setErro(null)
    try {
      const r = await copiar.mutateAsync({ loja_destino_id: destino, item_ids: [...itemIds] })
      const partes = [`${r.copiados} ${r.copiados === 1 ? 'item copiado' : 'itens copiados'}`]
      if (r.ignorados > 0) partes.push(`${r.ignorados} já existiam na outra loja e ficaram como estavam`)
      setResultado(partes.join('. ') + '.')
    } catch (e) {
      setErro(e instanceof ApiError ? e.message : 'Não foi possível copiar. Tente de novo.')
    }
  }

  return (
    <Dialog
      aberto={aberto}
      onFechar={onFechar}
      titulo="Copiar para outra loja"
      className="max-w-md"
      acoes={
        resultado ? (
          <Button className="w-full" onClick={onFechar}>
            Fechar
          </Button>
        ) : (
          <>
            <Button
              className="w-full"
              loading={copiar.isPending}
              disabled={!destino}
              onClick={() => void confirmar()}
            >
              Copiar
            </Button>
            <Button variante="secondary" className="w-full" disabled={copiar.isPending} onClick={onFechar}>
              Cancelar
            </Button>
          </>
        )
      }
    >
      <div className="flex flex-col gap-4">
        {erro && <Banner tom="erro">{erro}</Banner>}
        {resultado && <Banner tom="sucesso">{resultado}</Banner>}
        {destinos.length === 0 ? (
          <Banner tom="info">Você não tem outra loja para receber a cópia.</Banner>
        ) : (
          !resultado && (
            <>
              <p className="text-sm text-tinta-2">
                Copia {rotulo} com as escolhas do cliente (tamanho, adicionais). Categorias e grupos que já existem na
                outra loja são reaproveitados.
              </p>
              <Field label="Loja de destino">
                <Select
                  ariaLabel="Loja de destino"
                  value={destino}
                  onChange={setDestino}
                  options={destinos.map((l) => ({ value: l.id, label: l.nome }))}
                />
              </Field>
            </>
          )
        )}
      </div>
    </Dialog>
  )
}
