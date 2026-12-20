// Aba Emissor sem emissor: o dono vê o convite ao formulário; a gerente vê que só o dono cadastra
// (marcos-r10-002). A tela não fala de um formulário que a gerente não vê.
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

let pode = false
vi.mock('@/shared/tenant', () => ({ usePodeNaLojaAtiva: () => pode }))
vi.mock('../api', () => ({
  useFiscalConfig: () => ({ isPending: false, isError: false, isSuccess: true, data: { configurada: false } }),
  useDefinirFiscalConfig: () => ({ isPending: false, mutateAsync: vi.fn() }),
  useAjustarFiscalConfig: () => ({ isPending: false, mutateAsync: vi.fn() }),
}))

import { ToastProvider } from '@/shared/ui'
import { FiscalConfig } from './FiscalConfig'

const montar = () => render(<ToastProvider><FiscalConfig /></ToastProvider>)

describe('Fiscal, aba Emissor sem emissor', () => {
  afterEach(cleanup)

  it('a gerente lê que só o dono cadastra e não é mandada a um formulário', () => {
    pode = false
    montar()
    expect(screen.getByText(/Só o dono cadastra os dados do emissor/)).toBeTruthy()
    expect(screen.queryByText(/ao lado/)).toBeNull()
  })

  it('o dono continua vendo o convite ao formulário', () => {
    pode = true
    montar()
    expect(screen.getByText(/Cadastre os dados ao lado/)).toBeTruthy()
  })
})
