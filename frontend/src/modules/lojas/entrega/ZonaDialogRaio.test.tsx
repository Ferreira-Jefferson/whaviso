// Zona por raio: com o centro da loja já preenchido, "Criar zona" funciona sem tocar no mapa
// (cida-r7v-03, kenji-r7v-09).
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
  return { ...real, useCentroLoja: () => ({ data: { lat: -23.55052, lng: -46.63331 } }) }
})

import { ZonaDialog } from './ZonaDialog'

describe('ZonaDialog: raio com o centro da loja', () => {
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

  it('cria a zona sem tocar no mapa', () => {
    render(
      <ToastProvider>
        <ZonaDialog aberto zona={null} aoFechar={() => undefined} />
      </ToastProvider>,
    )
    fireEvent.click(screen.getByRole('radio', { name: /raio/i }))
    fireEvent.change(screen.getByPlaceholderText('Ex.: Centro'), { target: { value: 'Raio 3 km' } })
    fireEvent.change(screen.getAllByPlaceholderText('R$ 0,00')[0]!, { target: { value: '5' } })
    fireEvent.click(screen.getByRole('button', { name: 'Criar zona' }))
    expect(screen.queryByRole('alert')).toBeNull()
    expect(criar).toHaveBeenCalledTimes(1)
    expect(criar.mock.calls[0]![0]).toMatchObject({
      tipo: 'raio',
      centro: { lat: -23.55052, lng: -46.63331 },
      taxa_cliente_centavos: 500,
    })
  })
})
