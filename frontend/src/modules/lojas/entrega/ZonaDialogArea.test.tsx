// Cadastro de zona por raio e por polígono na tela (verificação V1, fase 1 das personas).
// O mapa é trocado por um botão que entrega a área, para provar o corpo que a tela envia à api.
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

const CENTRO = { lat: -23.55, lng: -46.63 }
const ANEL: [number, number][] = [
  [-46.7, -23.6], [-46.5, -23.6], [-46.5, -23.4], [-46.7, -23.4], [-46.7, -23.6],
]
vi.mock('@/shared/mapa', () => ({
  SeletorArea: ({ modo, onChange }: { modo: 'raio' | 'poligono'; onChange: (a: unknown) => void }) => (
    <button
      type="button"
      onClick={() =>
        onChange(modo === 'raio' ? { tipo: 'raio', centro: CENTRO, metros: 4000.4 } : { tipo: 'poligono', anel: ANEL })
      }
    >
      Marcar área no mapa
    </button>
  ),
  useCentroLoja: () => ({ data: undefined }),
}))

import { ZonaDialog } from './ZonaDialog'

function abrir() {
  render(
    <ToastProvider>
      <ZonaDialog aberto zona={null} aoFechar={() => undefined} />
    </ToastProvider>,
  )
}

function preencher(nome: string, taxa: string, motoboy: string) {
  fireEvent.change(screen.getByPlaceholderText('Ex.: Centro'), { target: { value: nome } })
  const dinheiro = screen.getAllByPlaceholderText('R$ 0,00')
  fireEvent.change(dinheiro[0]!, { target: { value: taxa } })
  fireEvent.change(dinheiro[1]!, { target: { value: motoboy } })
}

describe('ZonaDialog: zona por raio e por polígono', { timeout: 30000 }, () => {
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

  it('raio: envia centro, metros inteiros, taxa e valor do motoboy em centavos', () => {
    abrir()
    fireEvent.click(screen.getByRole('radio', { name: /raio/i }))
    preencher('Raio 4 km', '11', '7')
    fireEvent.click(screen.getByRole('button', { name: 'Marcar área no mapa' }))
    fireEvent.click(screen.getByRole('button', { name: 'Criar zona' }))
    expect(screen.queryByRole('alert')).toBeNull()
    expect(criar).toHaveBeenCalledTimes(1)
    expect(criar.mock.calls[0]![0]).toMatchObject({
      tipo: 'raio', nome: 'Raio 4 km', centro: CENTRO, metros: 4000, taxa_cliente_centavos: 1100, valor_motoboy_centavos: 700,
    })
  })

  it('raio sem área marcada: avisa em português e não envia', () => {
    abrir()
    fireEvent.click(screen.getByRole('radio', { name: /raio/i }))
    preencher('Raio 4 km', '11', '7')
    fireEvent.click(screen.getByRole('button', { name: 'Criar zona' }))
    expect(screen.getByRole('alert').textContent).toContain('Defina o centro e o raio no mapa.')
    expect(criar).not.toHaveBeenCalled()
  })

  it('polígono: envia o anel como GeoJSON, taxa e valor do motoboy em centavos', () => {
    abrir()
    fireEvent.click(screen.getByRole('radio', { name: /pol/i }))
    preencher('Região Norte', '9', '4')
    fireEvent.click(screen.getByRole('button', { name: 'Marcar área no mapa' }))
    fireEvent.click(screen.getByRole('button', { name: 'Criar zona' }))
    expect(screen.queryByRole('alert')).toBeNull()
    expect(criar).toHaveBeenCalledTimes(1)
    expect(criar.mock.calls[0]![0]).toMatchObject({
      tipo: 'poligono', nome: 'Região Norte', area: { type: 'Polygon', coordinates: [ANEL] },
      taxa_cliente_centavos: 900, valor_motoboy_centavos: 400,
    })
  })

  it('polígono sem área desenhada: avisa em português e não envia', () => {
    abrir()
    fireEvent.click(screen.getByRole('radio', { name: /pol/i }))
    preencher('Região Norte', '9', '4')
    fireEvent.click(screen.getByRole('button', { name: 'Criar zona' }))
    expect(screen.getByRole('alert').textContent).toContain('Desenhe a área no mapa')
    expect(criar).not.toHaveBeenCalled()
  })
})
