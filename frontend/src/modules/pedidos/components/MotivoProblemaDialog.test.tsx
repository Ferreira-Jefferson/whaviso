// patricia-r14-002: cancelar encomenda com sinal pago avisa que o sinal precisa ser devolvido.
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { MotivoProblemaDialog } from './MotivoProblemaDialog'

const montar = (o: { cancelamento: boolean; sinal?: number }) =>
  render(
    <MotivoProblemaDialog
      codigo="FDC-1" cancelamento={o.cancelamento} sinalPagoCentavos={o.sinal} carregando={false} erro={null}
      aoConfirmar={() => undefined} aoCancelar={() => undefined}
    />,
  )

describe('MotivoProblemaDialog: aviso de sinal', () => {
  beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
  })
  afterEach(cleanup)

  it('cancelar com sinal pago diz quanto devolver', () => {
    montar({ cancelamento: true, sinal: 7500 })
    expect(screen.getByRole('status').textContent).toMatch(/já pagou R\$\s*75,00 de sinal\. Esse valor precisa ser devolvido/)
  })

  it('sem sinal ou marcando problema, não mostra o aviso', () => {
    montar({ cancelamento: true, sinal: 0 })
    expect(screen.queryByRole('status')).toBeNull()
    cleanup()
    montar({ cancelamento: false, sinal: 7500 })
    expect(screen.queryByRole('status')).toBeNull()
  })
})
