// Visão só de leitura das zonas e taxas de uma loja, para quem não gerencia a loja (ex.: atendente).
// As zonas operam na loja ativa do shell (header x-loja-id): abrir o diálogo torna a loja ativa.
import { useEffect } from 'react'
import { useTenant } from '@/shared/tenant'
import { Dialog } from '@/shared/ui'
import type { LojaSaida as Loja } from '@/shared/contracts/_generated/lojas'
import { GestaoEntrega } from '../entrega/GestaoEntrega'

export function ZonasLojaDialog({ loja, onFechar }: { loja: Loja; onFechar: () => void }) {
  const { lojas, lojaAtiva, selecionarLoja } = useTenant()

  useEffect(() => {
    if (lojas.some((l) => l.id === loja.id)) selecionarLoja(loja.id)
  }, [loja.id, lojas, selecionarLoja])

  return (
    <Dialog aberto onFechar={onFechar} titulo={`Zonas e taxas de ${loja.nome}`} className="max-h-[88vh] max-w-3xl overflow-y-auto">
      {lojaAtiva?.id === loja.id ? (
        <GestaoEntrega />
      ) : (
        <div className="rounded-card border border-linha bg-papel-2 p-4 text-sm text-tinta-2">Preparando a loja...</div>
      )}
    </Dialog>
  )
}
