// Convite com uma loja só: a loja já vem marcada e o botão funciona sem marcar nada (cida r4).
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { ConvidarDialog } from './ConvidarDialog'

function renderizar(lojas: { id: string; nome: string }[], onConfirmar = vi.fn(), podeConvidarGerente = true) {
  render(
    <ConvidarDialog
      aberto
      lojas={lojas}
      carregando={false}
      erro={null}
      link={null}
      podeConvidarGerente={podeConvidarGerente}
      onConfirmar={onConfirmar}
      onFechar={() => undefined}
    />,
  )
  return onConfirmar
}

describe('ConvidarDialog: loja marcada', () => {
  beforeAll(() => {
    // jsdom não implementa showModal/close.
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.removeAttribute('open')
    }
  })
  afterEach(() => cleanup())

  it('conta com 1 loja: a loja vem marcada e o convite sai sem marcar nada', () => {
    const onConfirmar = renderizar([{ id: 'loja-1', nome: 'Marmitaria da Cida' }])
    expect((screen.getByLabelText('Marmitaria da Cida') as HTMLInputElement).checked).toBe(true)
    fireEvent.change(screen.getByPlaceholderText('nome@exemplo.com'), { target: { value: 'ana@x.lab' } })
    fireEvent.click(screen.getByRole('button', { name: 'Criar convite' }))
    expect(onConfirmar).toHaveBeenCalledWith({ email: 'ana@x.lab', papel: 'gerente', lojaIds: ['loja-1'] })
  })

  it('conta com 2 lojas: nenhuma vem marcada e pede para escolher', () => {
    const onConfirmar = renderizar([
      { id: 'loja-1', nome: 'Loja A' },
      { id: 'loja-2', nome: 'Loja B' },
    ])
    expect((screen.getByLabelText('Loja A') as HTMLInputElement).checked).toBe(false)
    fireEvent.change(screen.getByPlaceholderText('nome@exemplo.com'), { target: { value: 'ana@x.lab' } })
    fireEvent.click(screen.getByRole('button', { name: 'Criar convite' }))
    expect(onConfirmar).not.toHaveBeenCalled()
    expect(screen.getByText('Escolha ao menos uma loja.')).toBeTruthy()
  })

  it('o dono escolhe entre gerente, atendente, financeiro e convidado', () => {
    renderizar([{ id: 'loja-1', nome: 'Loja A' }])
    const opcoes = screen.getAllByRole('option').map((o) => o.textContent)
    expect(opcoes).toEqual(['Gerente da loja', 'Atendente', 'Financeiro', 'Convidado (só leitura)'])
  })

  it('o gerente não vê o cargo de gerente: convida só atendente e financeiro', () => {
    const onConfirmar = renderizar([{ id: 'loja-1', nome: 'Loja A' }], vi.fn(), false)
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Atendente', 'Financeiro', 'Convidado (só leitura)'])
    fireEvent.change(screen.getByRole('combobox', { name: 'Cargo' }), { target: { value: 'financeiro' } })
    fireEvent.change(screen.getByPlaceholderText('nome@exemplo.com'), { target: { value: 'tania@x.lab' } })
    fireEvent.click(screen.getByRole('button', { name: 'Criar convite' }))
    expect(onConfirmar).toHaveBeenCalledWith({ email: 'tania@x.lab', papel: 'financeiro', lojaIds: ['loja-1'] })
  })

  it('explica que motoboy não entra no painel (diego-r8v-35)', () => {
    renderizar([{ id: 'loja-1', nome: 'Loja A' }])
    expect(screen.getByText(/Motoboy não entra no painel/)).toBeTruthy()
  })
})

describe('ConvidarDialog: convite criado', () => {
  afterEach(() => cleanup())

  it('oferece Copiar e Enviar pelo WhatsApp com o link do convite', () => {
    render(
      <ConvidarDialog
        aberto
        lojas={[{ id: 'loja-1', nome: 'Loja A' }]}
        carregando={false}
        erro={null}
        link="https://app.whaviso.lab/convite/tok"
        onConfirmar={() => undefined}
        onFechar={() => undefined}
      />,
    )
    expect(screen.getByRole('button', { name: /Copiar/ })).toBeTruthy()
    const a = screen.getByRole('link', { name: /Enviar pelo WhatsApp/ }) as HTMLAnchorElement
    expect(decodeURIComponent(a.href)).toContain('https://app.whaviso.lab/convite/tok')
  })
})
