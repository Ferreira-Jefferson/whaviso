// Aba Documentos sem emissor: o dono é levado à aba Emissor; o gerente lê que só o dono cadastra
// e não recebe o botão (marcos-r11-001).
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

let pode = false
vi.mock('@/shared/tenant', () => ({ usePodeNaLojaAtiva: () => pode }))
vi.mock('../api', () => ({
  useFiscalConfig: () => ({ isSuccess: true, data: { configurada: false } }),
  usePedidosEmissiveis: () => ({ data: [] }),
  useEmitirDocumento: () => ({ mutateAsync: vi.fn() }),
  useEmitirAuto: () => ({ mutateAsync: vi.fn() }),
}))

import { ToastProvider } from '@/shared/ui'
import { PedidosEmitir } from './PedidosEmitir'

const montar = () => render(<ToastProvider><PedidosEmitir aoConfigurar={() => undefined} /></ToastProvider>)

describe('Fiscal, aba Documentos sem emissor', () => {
  afterEach(cleanup)

  it('o gerente lê "Peça ao dono" e não vê o botão do Emissor', () => {
    pode = false
    montar()
    expect(screen.getByText(/Peça ao dono para cadastrar/)).toBeTruthy()
    expect(screen.queryByText(/Cadastre os dados dele/)).toBeNull()
    expect(screen.queryByRole('button', { name: 'Ir para o Emissor' })).toBeNull()
  })

  it('o dono continua vendo o botão para o Emissor', () => {
    pode = true
    montar()
    expect(screen.getByText(/Cadastre os dados dele/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Ir para o Emissor' })).toBeTruthy()
  })
})

describe('Fiscal, emitir com item sem dado fiscal (patricia-r17-002)', () => {
  it('mantém a mensagem da api na tela e aponta a aba Itens', async () => {
    vi.resetModules()
    vi.doMock('../api', async () => {
      const { ApiError } = await import('@/shared/api_client')
      return {
        useFiscalConfig: () => ({ isSuccess: true, data: { configurada: true, ativo: true } }),
        usePedidosEmissiveis: () => ({
          isPending: false,
          data: [{ pedido_id: 'p1', codigo: 'FDC-1', criado_em: '2026-12-20T10:00:00Z', total_centavos: 1000 }],
        }),
        useEmitirDocumento: () => ({
          mutateAsync: () => Promise.reject(new ApiError('itens_sem_dado_fiscal', 'Cadastre os dados fiscais destes itens: Cappuccino', 422)),
        }),
        useEmitirAuto: () => ({ mutateAsync: vi.fn() }),
      }
    })
    const { PedidosEmitir: Comp } = await import('./PedidosEmitir')
    const { ToastProvider: TP } = await import('@/shared/ui')
    render(<TP><Comp /></TP>)
    screen.getByRole('button', { name: 'Emitir NFC-e' }).click()
    const alerta = await screen.findByRole('alert')
    expect(alerta.textContent).toMatch(/Cappuccino/)
    expect(alerta.textContent).toMatch(/aba Itens/)
    // patricia-r18-001: ponto final depois da lista de itens, antes da orientação.
    expect(alerta.textContent).toContain('Cappuccino. Cadastre esses dados na aba Itens')
  })
})
