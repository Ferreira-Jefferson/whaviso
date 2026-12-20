// Clientes: o seletor "Lista | CRM" só aparece para quem tem a permissão do CRM (joana-r11-004).
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

let pode = false
vi.mock('@/shared/tenant', () => ({ usePodeNaLojaAtiva: () => pode }))
vi.mock('./Clientes', () => ({ default: () => <p>Lista de clientes</p> }))
vi.mock('../crm/pages/Crm', () => ({ default: () => <p>Tela CRM</p> }))

import ClientesHub from './Hub'

describe('Clientes: seletor CRM', () => {
  afterEach(cleanup)

  it('sem a permissão do CRM, não há seletor e a lista aparece', () => {
    pode = false
    render(<ClientesHub />)
    expect(screen.queryByRole('radio', { name: 'CRM' })).toBeNull()
    expect(screen.queryByText('CRM')).toBeNull()
    expect(screen.getByText('Lista de clientes')).toBeTruthy()
  })

  it('com a permissão, o seletor CRM aparece', () => {
    pode = true
    render(<ClientesHub />)
    expect(screen.getByText('CRM')).toBeTruthy()
  })
})
