// "Sair mesmo assim": taxa e valor do motoboy já vêm preenchidos pela sugestão e o dono pode mudar na hora.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import type { PedidoPronto } from '../api'
import { ForaDaAreaDialog } from './ForaDaAreaDialog'

const pedido = {
  pedido_id: '11111111-1111-4111-8111-111111111111',
  codigo: '261215-004',
  total_centavos: 2000,
  taxa_entrega_centavos: 0,
  valor_motoboy_centavos: 0,
  sugestao_fora_da_area: { zona_nome: 'Sul', taxa_centavos: 900, valor_motoboy_centavos: 1200 },
} as PedidoPronto

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute('open')
  }
})
afterEach(cleanup)

const abrir = (p: PedidoPronto, porAplicativo = false, aoConfirmar = vi.fn()) => {
  render(
    <ForaDaAreaDialog pedido={p} porAplicativo={porAplicativo} salvando={false} aoConfirmar={aoConfirmar} aoFechar={() => undefined} />,
  )
  return aoConfirmar
}

describe('ForaDaAreaDialog', () => {
  it('abre com a taxa da zona mais próxima e o maior valor do motoboy, e confirma os dois', () => {
    const aoConfirmar = abrir(pedido)
    expect(screen.getByText(/zona mais próxima é Sul/)).toBeTruthy()
    expect((screen.getByLabelText('Taxa de entrega') as HTMLInputElement).value).toMatch(/^(R\$\s?)?9(,00)?$/)
    expect((screen.getByLabelText('Valor do motoboy') as HTMLInputElement).value).toMatch(/^(R\$\s?)?12(,00)?$/)
    fireEvent.click(screen.getByRole('button', { name: 'Sair mesmo assim' }))
    expect(aoConfirmar).toHaveBeenCalledWith(900, 1200)
  })

  it('o dono edita o valor do motoboy antes de confirmar', () => {
    const aoConfirmar = abrir(pedido)
    const valor = screen.getByLabelText('Valor do motoboy')
    fireEvent.change(valor, { target: { value: '15' } })
    fireEvent.click(screen.getByRole('button', { name: 'Sair mesmo assim' }))
    expect(aoConfirmar).toHaveBeenCalledWith(900, 1500)
  })

  it('por aplicativo não mostra o valor do motoboy', () => {
    abrir(pedido, true)
    expect(screen.queryByLabelText('Valor do motoboy')).toBeNull()
  })
})
