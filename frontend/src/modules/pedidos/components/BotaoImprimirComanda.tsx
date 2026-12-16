import { useState } from 'react'
import { ApiError, apiClient } from '@/shared/api_client'
import { PedidoImpressaoSaida } from '@/shared/contracts/_generated/pedidos'
import { Button, useToast } from '@/shared/ui'
import { imprimirHtml } from './imprimir_html'

interface Props {
  pedidoId: string
  /** Injetável nos testes; o padrão abre a impressão do navegador. */
  imprimir?: (html: string) => void
}

/** Botão do dono para imprimir a comanda do pedido (a mesma que o motoboy e a cozinha leem). */
export function BotaoImprimirComanda({ pedidoId, imprimir = imprimirHtml }: Props) {
  const { mostrarToast } = useToast()
  const [ocupado, setOcupado] = useState(false)

  async function imprimirComanda() {
    setOcupado(true)
    try {
      const r = await apiClient.get<PedidoImpressaoSaida>(`/pedidos/${pedidoId}/impressao`, {
        query: { formato: 'html' },
        schema: PedidoImpressaoSaida,
      })
      imprimir(r.conteudo)
    } catch (e) {
      mostrarToast(e instanceof ApiError ? e.message : 'Não foi possível abrir a comanda. Tente de novo.', { tom: 'erro' })
    } finally {
      setOcupado(false)
    }
  }

  return (
    <Button variante="secondary" className="w-full" disabled={ocupado} onClick={() => void imprimirComanda()}>
      {ocupado ? 'Abrindo a comanda…' : 'Imprimir comanda'}
    </Button>
  )
}
