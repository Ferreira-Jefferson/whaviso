// Zona por raio quando o endereço da loja não é achado: a tela diz isso e pede o centro no mapa,
// sem fingir um centro padrão (cida-r7v-03).
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider } from '@/shared/ui'

const criar = vi.fn()
vi.mock('./api', () => ({
  useCriarZona: () => ({ mutate: criar, isPending: false }),
  useAtualizarZona: () => ({ mutate: vi.fn(), isPending: false }),
  useAlternarZona: () => ({ mutate: vi.fn(), isPending: false }),
  useCobrancaZonas: () => ({ data: undefined }),
}))
vi.mock('@/shared/mapa/SeletorAreaLeaflet', () => ({ default: () => null, SeletorAreaLeaflet: () => null }))
vi.mock('@/shared/mapa', async (importar) => {
  const real = await importar<typeof import('@/shared/mapa')>()
  return { ...real, useCentroLoja: () => ({ data: null }) }
})

import { ZonaDialog } from './ZonaDialog'

describe('ZonaDialog: raio com a loja sem ponto no mapa', () => {
  beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.removeAttribute('open')
    }
  })
  beforeEach(() => criar.mockReset())
  afterEach(cleanup)

  it('avisa que não achou o endereço, não mostra centro padrão e não cria a zona', () => {
    render(
      <ToastProvider>
        <ZonaDialog aberto zona={null} aoFechar={() => undefined} />
      </ToastProvider>,
    )
    fireEvent.click(screen.getByRole('radio', { name: /raio/i }))
    expect(screen.getByText(/Não achamos o endereço da loja no mapa/)).toBeTruthy()
    expect(screen.getByTestId('centro-do-raio').textContent).toMatch(/ainda não definido/)
    expect(screen.getByTestId('centro-do-raio').textContent).not.toMatch(/-23,55/)
    fireEvent.change(screen.getByPlaceholderText('Ex.: Centro'), { target: { value: 'Raio 3 km' } })
    fireEvent.change(screen.getAllByPlaceholderText('R$ 0,00')[0]!, { target: { value: '5' } })
    fireEvent.click(screen.getByRole('button', { name: 'Criar zona' }))
    expect(screen.getByText('Defina o centro e o raio no mapa.')).toBeTruthy()
    expect(criar).not.toHaveBeenCalled()
  })
})
