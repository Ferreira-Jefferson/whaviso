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
