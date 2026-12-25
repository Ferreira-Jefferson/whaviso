// Zona: o valor pago ao motoboy é opcional. Vazio vale R$ 0,00 e a zona salva.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

// Peça de várias lojas, com teste próprio em shared/trazer_de_loja.
vi.mock('@/shared/trazer_de_loja', () => ({ TrazerDeLoja: () => null, AvisoSoDestaLoja: () => null }))
import { Dialog, ToastProvider } from '@/shared/ui'

const criar = vi.fn()
const atualizar = vi.fn()
let padrao: number | null = null
vi.mock('./api', () => ({
  useCobrancaZonas: () => ({ data: { modo: 'bairro', valor_motoboy_padrao_centavos: padrao } }),
  useCriarZona: () => ({ mutate: criar, isPending: false }),
  useAtualizarZona: () => ({ mutate: atualizar, isPending: false }),
  useAlternarZona: () => ({ mutate: vi.fn(), isPending: false }),
}))
vi.mock('@/shared/mapa', () => ({
  SeletorArea: () => null,
  useCentroLoja: () => ({ data: undefined }),
}))

import { ZonaDialog } from './ZonaDialog'

describe('ZonaDialog: valor do motoboy opcional', () => {
  beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.removeAttribute('open')
    }
  })
  beforeEach(() => {
    criar.mockReset()
    atualizar.mockReset()
    padrao = null
  })
  afterEach(cleanup)

  it('salva com o valor do motoboy vazio e envia R$ 0,00 (0 centavos)', () => {
    render(
      <ToastProvider>
        <ZonaDialog aberto zona={null} aoFechar={() => undefined} />
      </ToastProvider>,
    )
    fireEvent.change(screen.getByPlaceholderText('Ex.: Centro'), { target: { value: 'Centro' } })
    fireEvent.change(screen.getByPlaceholderText('Ex.: Vila Madalena'), { target: { value: 'Centro' } })
    const dinheiro = screen.getAllByPlaceholderText('R$ 0,00')
    fireEvent.change(dinheiro[0]!, { target: { value: '5' } })
    fireEvent.click(screen.getByRole('button', { name: 'Criar zona' }))
    expect(screen.queryByRole('alert')).toBeNull()
    expect(criar).toHaveBeenCalledTimes(1)
    expect(criar.mock.calls[0]![0]).toMatchObject({ tipo: 'bairro', taxa_cliente_centavos: 500, valor_motoboy_centavos: 0 })
  })

  it('zona nova abre com o valor padrão do motoboy da loja e salva com ele (cida, zonas)', () => {
    padrao = 500
    render(
      <ToastProvider>
        <ZonaDialog aberto zona={null} aoFechar={() => undefined} />
      </ToastProvider>,
    )
    fireEvent.change(screen.getByPlaceholderText('Ex.: Vila Madalena'), { target: { value: 'Pinheiros' } })
    fireEvent.change(screen.getAllByPlaceholderText('R$ 0,00')[0]!, { target: { value: '8' } })
    expect((screen.getAllByRole('textbox').find((e) => (e as HTMLInputElement).value.includes('5,00')) as HTMLInputElement).value).toContain('5,00')
    fireEvent.click(screen.getByRole('button', { name: 'Criar zona' }))
    expect(criar.mock.calls[0]![0]).toMatchObject({ valor_motoboy_centavos: 500 })
  })

  it('zona por bairro sem nome usa o bairro como nome (cida-r10-p3-zona-nome-bairro)', () => {
    render(
      <ToastProvider>
        <ZonaDialog aberto zona={null} aoFechar={() => undefined} />
      </ToastProvider>,
    )
    fireEvent.change(screen.getByPlaceholderText('Ex.: Vila Madalena'), { target: { value: 'Pinheiros' } })
    fireEvent.change(screen.getAllByPlaceholderText('R$ 0,00')[0]!, { target: { value: '5' } })
    fireEvent.click(screen.getByRole('button', { name: 'Criar zona' }))
    expect(screen.queryByRole('alert')).toBeNull()
    expect(criar.mock.calls[0]![0]).toMatchObject({ tipo: 'bairro', nome: 'Pinheiros', bairro: 'Pinheiros' })
  })

  it('zona por bairro mostra "(opcional)" no rótulo do nome (cida-r11-003)', () => {
    render(
      <ToastProvider>
        <ZonaDialog aberto zona={null} aoFechar={() => undefined} />
      </ToastProvider>,
    )
    expect(screen.getByText('Nome da zona (opcional)')).toBeTruthy()
  })

  it('criar a zona fecha só o diálogo da zona: o "Editar loja" continua aberto (Cida, rodada 1)', () => {
    // O close nativo do dialog interno é simulado como no navegador (evento no próprio dialog).
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.removeAttribute('open')
      this.dispatchEvent(new Event('close'))
    }
    criar.mockImplementation((...args: unknown[]) => {
      ;(args[1] as { onSuccess: () => void } | undefined)?.onSuccess()
    })
    const fecharLoja = vi.fn()
    function Tela() {
      const [zonaAberta, setZonaAberta] = useState(true)
      return (
        <ToastProvider>
          <Dialog aberto onFechar={fecharLoja} titulo="Editar loja">
            <ZonaDialog aberto={zonaAberta} zona={null} aoFechar={() => setZonaAberta(false)} />
          </Dialog>
        </ToastProvider>
      )
    }
    render(<Tela />)
    fireEvent.change(screen.getByPlaceholderText('Ex.: Centro'), { target: { value: 'Centro' } })
    fireEvent.change(screen.getByPlaceholderText('Ex.: Vila Madalena'), { target: { value: 'Centro' } })
    fireEvent.change(screen.getAllByPlaceholderText('R$ 0,00')[0]!, { target: { value: '5' } })
    fireEvent.click(screen.getByRole('button', { name: 'Criar zona' }))
    expect(criar).toHaveBeenCalledTimes(1)
    expect(fecharLoja).not.toHaveBeenCalled()
    expect(screen.getByRole('heading', { name: 'Editar loja', hidden: true })).toBeTruthy()
  })

  it('editar a taxa de 7,00 para 700,00 pede confirmação e só envia depois dela (patricia-r13-001)', () => {
    const zona = {
      id: 'z1', tipo: 'bairro', nome: 'Centro', bairro: 'Centro', ativo: true, area: null, pedidos_em_aberto: 0,
      taxa_cliente_centavos: 700, valor_motoboy_centavos: 0, pedido_minimo_centavos: null, frete_gratis_acima_centavos: null,
    } as unknown as Parameters<typeof ZonaDialog>[0]['zona']
    render(
      <ToastProvider>
        <ZonaDialog aberto zona={zona} aoFechar={() => undefined} />
      </ToastProvider>,
    )
    const taxa = screen.getAllByPlaceholderText('R$ 0,00')[0]!
    fireEvent.focus(taxa)
    fireEvent.change(taxa, { target: { value: '700' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(atualizar).not.toHaveBeenCalled()
    expect(screen.getByText(/Taxa cobrada do cliente: era/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Salvar mesmo assim' }))
    expect(atualizar).toHaveBeenCalledTimes(1)
    expect(atualizar.mock.calls[0]![0].patch).toMatchObject({ taxa_cliente_centavos: 70000 })
  })
})
