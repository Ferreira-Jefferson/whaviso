import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeAll, expect, it } from 'vitest'
import { Dialog, PainelFlutuante } from '.'

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open') }
})
afterEach(cleanup)

const Cena = ({ aberto }: { aberto: boolean }) => (
  <>
    <Dialog aberto={aberto} onFechar={() => undefined} titulo="Janela">Corpo</Dialog>
    <PainelFlutuante rotulo="Ajuda">Texto</PainelFlutuante>
  </>
)

it('entra na janela aberta, para continuar usável, e sai quando ela fecha', async () => {
  const { rerender } = render(<Cena aberto={false} />)
  expect(screen.getByRole('region', { name: 'Ajuda' }).closest('dialog')).toBeNull()
  rerender(<Cena aberto />)
  await waitFor(() => expect(screen.getByRole('region', { name: 'Ajuda' }).closest('dialog')).not.toBeNull())
  rerender(<Cena aberto={false} />)
  await waitFor(() => expect(screen.getByRole('region', { name: 'Ajuda' }).closest('dialog')).toBeNull())
})
