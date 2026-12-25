// Um <dialog> modal cobre e deixa inerte o que está fora dele. Calendário e dica precisam nascer DENTRO
// da janela e entrar na camada superior; o Esc fecha só o que está por cima.
import { useState } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DateInput } from './DateInput'
import { Dialog } from './Dialog'
import { Field } from './Field'

const showPopover = vi.fn()
const proto = HTMLElement.prototype as unknown as { showPopover?: () => void }
const aoFecharJanela = vi.fn()

function Janela() {
  const [data, setData] = useState('2026-10-05')
  return (
    <Dialog aberto onFechar={aoFecharJanela} titulo="Exceções">
      <Field label="Data" dica="Dia em que a loja fecha.">
        <DateInput value={data} onChange={(e) => setData(e.target.value)} />
      </Field>
    </Dialog>
  )
}

const janela = () => screen.getByRole('dialog', { name: 'Exceções' })
const calendario = () => screen.queryByRole('dialog', { name: 'Escolher data' })
const abrirCalendario = () => fireEvent.click(screen.getByRole('button', { name: 'Abrir calendário' }))

describe('CamadaFlutuante dentro de uma janela', () => {
  beforeEach(() => {
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
    proto.showPopover = showPopover
  })
  afterEach(() => {
    cleanup()
    delete proto.showPopover
    vi.clearAllMocks()
  })

  it('o calendário nasce dentro da janela e entra na camada superior', () => {
    render(<Janela />)
    abrirCalendario()
    expect(janela().contains(calendario())).toBe(true)
    expect(calendario()?.getAttribute('popover')).toBe('manual')
    expect(showPopover).toHaveBeenCalledOnce()
  })

  it('escolher um dia grava a data, fecha o calendário e mantém a janela', () => {
    render(<Janela />)
    abrirCalendario()
    fireEvent.click(calendario()!.querySelector('[data-iso="2026-10-20"]')!)
    expect((screen.getByLabelText('Data') as HTMLInputElement).value).toBe('20/10/2026')
    expect(calendario()).toBeNull()
    expect(aoFecharJanela).not.toHaveBeenCalled()
  })

  it('o Esc fecha só o calendário e devolve o foco ao botão', () => {
    render(<Janela />)
    abrirCalendario()
    const botao = screen.getByRole('button', { name: 'Abrir calendário' })
    // false = preventDefault: o navegador não repassa o Esc ao <dialog>.
    expect(fireEvent.keyDown(botao, { key: 'Escape' })).toBe(false)
    expect(calendario()).toBeNull()
    expect(document.activeElement).toBe(botao)
    // Sem calendário aberto, o Esc volta a ser da janela.
    expect(fireEvent.keyDown(botao, { key: 'Escape' })).toBe(true)
  })

  it('clique fora fecha o calendário; clique dentro não', () => {
    render(<Janela />)
    abrirCalendario()
    fireEvent.mouseDown(screen.getByRole('button', { name: 'Próximo mês' }))
    expect(calendario()).not.toBeNull()
    fireEvent.mouseDown(janela())
    expect(calendario()).toBeNull()
  })

  it('a janela fechou por outro caminho: o calendário fecha junto', () => {
    render(<Janela />)
    abrirCalendario()
    fireEvent(janela(), new Event('close'))
    expect(calendario()).toBeNull()
  })

  it('a dica (?) também nasce dentro da janela, na camada superior', () => {
    render(<Janela />)
    fireEvent.mouseEnter(screen.getByRole('button', { name: 'Sobre: Data' }))
    const dica = screen.getByRole('tooltip')
    expect(janela().contains(dica)).toBe(true)
    expect(dica.getAttribute('popover')).toBe('manual')
    expect(showPopover).toHaveBeenCalledOnce()
  })
})
