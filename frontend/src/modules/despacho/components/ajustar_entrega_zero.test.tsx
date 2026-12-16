// Taxa e valor do motoboy: os dois campos zerados parecem iguais, sem "0" de um lado e "R$ 0,00" do outro
// (cida-r7v-04).
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import type { PedidoPronto } from '../api'
import { AjustarEntregaDialog } from './AjustarEntregaDialog'

const pedido = {
  pedido_id: '11111111-1111-4111-8111-111111111111',
  codigo: '261215-004',
  total_centavos: 7500,
  taxa_entrega_centavos: 0,
  valor_motoboy_centavos: 0,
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

describe('AjustarEntregaDialog com taxa e repasse zerados', () => {
  it('os dois campos abrem iguais, com o placeholder R$ 0,00', () => {
    render(<AjustarEntregaDialog pedido={pedido} salvando={false} aoSalvar={() => undefined} aoFechar={() => undefined} />)
    const taxa = screen.getByLabelText('Taxa de entrega') as HTMLInputElement
    const valor = screen.getByLabelText('Valor do motoboy') as HTMLInputElement
    expect(taxa.value).toBe(valor.value)
    expect(taxa.placeholder).toBe('R$ 0,00')
  })
})
