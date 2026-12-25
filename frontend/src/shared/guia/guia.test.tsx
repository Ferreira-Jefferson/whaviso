import { useState } from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { Button, Dialog, Input } from '@/shared/ui'
import { BotaoGuia, GuiaProvider } from '.'

const fechar = vi.fn()
const TELAS = [{ caminho: 'caixa', rotulo: 'Caixa', descricao: 'Abra, registre e feche o caixa do dia.' }]

function Tela() {
  const [aberto, setAberto] = useState(false)
  return (
    <main id="conteudo">
      <Button data-guia="caixa.fechar" onClick={() => setAberto(true)}>Fechar caixa</Button>
      <Dialog aberto={aberto} onFechar={() => setAberto(false)} titulo="Janela de fechar">
        <Input data-guia="caixa.contado" aria-label="Contado" />
        <Button data-guia="caixa.fechar-confirmar" onClick={fechar}>Confirmar</Button>
      </Dialog>
    </main>
  )
}

function montar(permissoes = ['caixa:gerir'], rota = '/caixa') {
  render(
    <MemoryRouter initialEntries={[rota]}>
      <GuiaProvider telas={TELAS} pode={(p) => permissoes.includes(p)}>
        <BotaoGuia />
        <Tela />
      </GuiaProvider>
    </MemoryRouter>,
  )
}
const ligar = async () => {
  fireEvent.click(screen.getByRole('button', { name: 'Guia' }))
  return screen.findByRole('searchbox', { name: 'O que você quer fazer?' }, { timeout: 20000 })
}

describe('Guia', () => {
  beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
    HTMLDialogElement.prototype.close = function () { this.removeAttribute('open') }
  })
  afterEach(() => {
    cleanup()
    fechar.mockClear()
  })

  it('começa desligado; Esc desliga e devolve o foco ao botão', async () => {
    montar()
    expect(screen.queryByRole('region', { name: 'Guia' })).toBeNull()
    await ligar()
    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(screen.queryByRole('region', { name: 'Guia' })).toBeNull()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Guia' }))
  })

  it('explorar explica a parte tocada e não executa a ação', async () => {
    montar()
    await ligar()
    fireEvent.click(screen.getByRole('button', { name: 'Explorar esta tela' }))
    const botao = document.querySelector<HTMLElement>('[data-guia="caixa.fechar"]')!
    fireEvent.click(botao)
    expect(await screen.findByText('Encerra o caixa do turno e compara os valores.')).toBeTruthy()
    expect(screen.queryByRole('dialog', { name: 'Janela de fechar' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Desligar o Guia' }))
    fireEvent.click(botao)
    expect(screen.getByRole('dialog', { name: 'Janela de fechar' })).toBeTruthy()
  })

  it('passo a passo: segue a janela, fica usável dentro dela e deixa a confirmação com a pessoa', async () => {
    montar()
    fireEvent.change(await ligar(), { target: { value: 'como fecho o caixa' } })
    fireEvent.click(screen.getByRole('button', { name: 'Fechar o caixa' }))
    expect(screen.getByText('Passo 1 de 3')).toBeTruthy()
    fireEvent.click(document.querySelector('[data-guia="caixa.fechar"]')!)
    expect(await screen.findByText('Passo 2 de 3')).toBeTruthy()
    await waitFor(() => expect(screen.getByRole('region', { name: 'Guia' }).closest('dialog')).not.toBeNull())
    expect(document.querySelector('[data-guia="caixa.contado"]')!.hasAttribute('data-guia-foco')).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Próximo' }))
    expect(screen.getByText('Passo 3 de 3')).toBeTruthy()
    expect(fechar).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }))
    expect(fechar).toHaveBeenCalledTimes(1)
    expect(await screen.findByText('Fim do passo a passo')).toBeTruthy()
  })

  it('só oferece o que o cargo pode fazer', async () => {
    montar([])
    fireEvent.change(await ligar(), { target: { value: 'fechar o caixa' } })
    expect(screen.queryByRole('button', { name: 'Fechar o caixa' })).toBeNull()
  })

  it('diz por que a parte não está na tela', async () => {
    montar()
    await ligar()
    fireEvent.click(screen.getByRole('button', { name: 'Abrir o caixa' }))
    expect(await screen.findByText('O caixa já está aberto. Você pode registrar as vendas.', {}, { timeout: 4000 })).toBeTruthy()
  })

  it('oferece o manual em PDF para baixar', async () => {
    montar()
    await ligar()
    const link = screen.getByRole('link', { name: 'Baixar o manual (PDF)' })
    expect(link.getAttribute('href')).toBe('/manual-whaviso.pdf')
    expect(link.hasAttribute('download')).toBe(true)
  })
})
