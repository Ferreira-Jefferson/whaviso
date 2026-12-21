// A faixa "N de M passos" reconsulta quando o cardápio é invalidado (patricia-r10-p3-faixa-passos).
import { describe, expect, it, vi } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { useReconsultarQuandoCardapioMuda } from './api'

describe('useReconsultarQuandoCardapioMuda', () => {
  it('invalida o onboarding quando a chave cardapio é invalidada, e só nela', async () => {
    const qc = new QueryClient()
    qc.setQueryData(['cardapio', 'itens'], [])
    const espiao = vi.spyOn(qc, 'invalidateQueries')
    const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    renderHook(() => useReconsultarQuandoCardapioMuda(true), { wrapper })

    await qc.invalidateQueries({ queryKey: ['outra'] })
    expect(espiao).not.toHaveBeenCalledWith({ queryKey: ['onboarding'] })

    await qc.invalidateQueries({ queryKey: ['cardapio'] })
    await waitFor(() => expect(espiao).toHaveBeenCalledWith({ queryKey: ['onboarding'] }))
  })

  it('reconsulta também quando a tela de horário, Pix, motoboy ou número grava (lojas, pagamentos, motoboys-conta, numeros)', async () => {
    const qc = new QueryClient()
    const espiao = vi.spyOn(qc, 'invalidateQueries')
    const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    renderHook(() => useReconsultarQuandoCardapioMuda(true), { wrapper })
    for (const raiz of ['lojas', 'pagamentos', 'motoboys-conta', 'numeros']) {
      qc.setQueryData([raiz, 'x'], [])
      espiao.mockClear()
      await qc.invalidateQueries({ queryKey: [raiz] })
      await waitFor(() => expect(espiao).toHaveBeenCalledWith({ queryKey: ['onboarding'] }))
    }
  })
})
