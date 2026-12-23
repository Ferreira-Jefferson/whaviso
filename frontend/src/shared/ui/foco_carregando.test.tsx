// @vitest-environment jsdom
import { useState } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { BotaoIcone } from './BotaoIcone'
import { Button } from './Button'
import { CarregarMais } from './CarregarMais'
import { Switch } from './Switch'
import { useLevarFoco } from './useLevarFoco'

afterEach(cleanup)

describe('botão em espera', () => {
  it('não envia o formulário de novo, nem pelo botão de fora, e mantém o foco', () => {
    const enviar = vi.fn((e: { preventDefault: () => void }) => e.preventDefault())
    const tela = (loading: boolean, podeEnviar: boolean) => (
      <>
        <form id="f" onSubmit={enviar}>
          <input aria-label="Valor" />
        </form>
        <Button type="submit" form="f" loading={loading} disabled={!podeEnviar}>
          Confirmar
        </Button>
      </>
    )
    const { rerender } = render(tela(false, true))
    const botao = screen.getByRole('button', { name: 'Confirmar' })
    botao.focus()
    fireEvent.click(botao)
    expect(enviar).toHaveBeenCalledTimes(1)

    // Mesmo que o formulário fique inválido na espera, o botão não vira disabled.
    rerender(tela(true, false))
    fireEvent.click(botao)
    fireEvent.click(botao)
    expect(enviar).toHaveBeenCalledTimes(1)
    expect((botao as HTMLButtonElement).disabled).toBe(false)
    expect(document.activeElement).toBe(botao)
  })

  it('BotaoIcone e Switch ignoram o clique e o clique não sobe', () => {
    const agir = vi.fn()
    const fora = vi.fn()
    render(
      // kit-excecao: contêiner só do teste, para provar que o clique não sobe
      <div onClick={fora}>
        <BotaoIcone rotulo="Enviar" carregando onClick={agir}>
          x
        </BotaoIcone>
        <Switch rotulo="Ativo" ligado carregando onMudar={agir} />
      </div>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Enviar' }))
    fireEvent.click(screen.getByRole('switch', { name: 'Ativo' }))
    expect(agir).not.toHaveBeenCalled()
    expect(fora).toHaveBeenCalledTimes(1)
  })
})

describe('botão que some', () => {
  it('CarregarMais leva o foco ao aviso de fim', () => {
    function Lista() {
      const [temMais, setTemMais] = useState(true)
      return <CarregarMais temMais={temMais} carregando={false} aoCarregar={() => setTemMais(false)} />
    }
    render(<Lista />)
    const botao = screen.getByRole('button', { name: 'Carregar mais' })
    botao.focus()
    fireEvent.click(botao)
    expect(document.activeElement).toBe(screen.getByText('Não há mais para carregar.'))
  })

  it('CarregarMais não mostra nada quando a lista já chega completa', () => {
    const { container } = render(<CarregarMais temMais={false} carregando={false} aoCarregar={() => undefined} />)
    expect(container.innerHTML).toBe('')
  })

  function Tela() {
    const [aberto, setAberto] = useState(false)
    const levarFoco = useLevarFoco()
    return aberto ? (
      <Button id="vender">Registrar venda</Button>
    ) : (
      <Button
        onClick={() => {
          levarFoco(() => document.getElementById('vender'))
          setAberto(true)
        }}
      >
        Abrir caixa
      </Button>
    )
  }

  it('useLevarFoco leva o foco à próxima ação', () => {
    render(<Tela />)
    const abrir = screen.getByRole('button', { name: 'Abrir caixa' })
    abrir.focus()
    fireEvent.click(abrir)
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Registrar venda' }))
  })
})
