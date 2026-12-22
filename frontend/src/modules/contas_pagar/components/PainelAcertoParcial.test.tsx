// cida-r8v-01: período com parte paga não mostra "Pago". Mostra o que foi pago e o que falta.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const linha = (o: Record<string, unknown>) => ({
  motoboy_id: 'm1', motoboy_nome: 'Diego', regime_pagamento: 'por_entrega', periodicidade_fixo: 'mensal',
  qtd_entregas: 3, entregas_centavos: 2100, dias_trabalhados: 0, fixo_centavos: 0, ajustes_centavos: 0,
  total_centavos: 2100, pago: false, pago_centavos: 1400, a_pagar_centavos: 700, pago_ate: '2026-12-10', lancamentos: [], cancelados: [], ...o,
})
const estado = vi.hoisted(() => ({ linhas: [] as unknown[], desDe: [] as string[] }))

vi.mock('../api', () => ({
  useAcertoPeriodo: (de: string) => {
    estado.desDe.push(de)
    return {
      isPending: false, isError: false, isSuccess: true, refetch: vi.fn(),
      data: { de, ate: '2026-12-16', total_centavos: 2100, linhas: estado.linhas },
    }
  },
  usePagarAcerto: () => ({ mutate: vi.fn(), isPending: false }),
  useAcertoConta: () => ({ isPending: true }),
}))
vi.mock('./AjusteAcertoDialog', () => ({ AjusteAcertoDialog: () => null }))
vi.mock('@/shared/tenant', () => ({ SeletorAlcance: () => null }))
vi.mock('@/shared/ui', async (orig) => ({ ...(await orig<object>()), useToast: () => ({ mostrarToast: vi.fn() }) }))

import { PainelAcerto } from './PainelAcerto'

afterEach(() => {
  cleanup()
  estado.linhas = []
  estado.desDe = []
})

describe('PainelAcerto: período parcialmente pago', () => {
  it('mostra o pago e o que falta, sem o selo "Pago", e leva ao que falta pagar', () => {
    estado.linhas = [linha({})]
    render(<PainelAcerto />)
    expect(screen.getByText(/Pago R\$\s*14,00 · Falta R\$\s*7,00/)).toBeTruthy()
    expect(screen.queryByText('Pago')).toBeNull()
    expect(screen.queryByText('Marcar como pago')).toBeNull()
    fireEvent.click(screen.getByText('Ver o que falta pagar'))
    expect((screen.getByRole('textbox', { name: 'De' }) as HTMLInputElement).value).toBe('11/12/2026')
  })

  it('período todo pago mostra o selo "Pago" e nenhum botão de pagar', () => {
    estado.linhas = [linha({ pago: true, pago_centavos: 2100, a_pagar_centavos: 0 })]
    render(<PainelAcerto />)
    expect(screen.getByText('Pago')).toBeTruthy()
    expect(screen.queryByText('Marcar como pago')).toBeNull()
  })

  it('lista os pedidos cancelados numa seção própria, fora do total (diego-r12-003)', () => {
    estado.linhas = [linha({
      cancelados: [{ pedido_id: 'p1', codigo: 'MC-016', total_centavos: 3200, motivo: 'cliente desistiu' }],
    })]
    render(<PainelAcerto />)
    expect(screen.getByText('Cancelados (1)')).toBeTruthy()
    expect(screen.getByText(/Pedido MC-016: cliente desistiu/)).toBeTruthy()
  })

  it('explica no detalhe que entrega de dia já pago entra no dia seguinte (tania-r16-001)', () => {
    estado.linhas = [linha({
      lancamentos: [{ id: 'l1', tipo: 'entrega', data: '2026-12-21', descricao: null, valor_centavos: 500 }],
    })]
    render(<PainelAcerto />)
    expect(screen.getByText(/Entrega feita num dia que já foi pago entra no dia seguinte/)).toBeTruthy()
  })

  it('período sem nada pago mantém o botão "Marcar como pago"', () => {
    estado.linhas = [linha({ pago_centavos: 0, a_pagar_centavos: 2100, pago_ate: null })]
    render(<PainelAcerto />)
    expect(screen.getByText('Marcar como pago')).toBeTruthy()
    expect(screen.queryByText(/Falta R\$/)).toBeNull()
  })

  it('o diálogo "Marcar como pago?" repete o aviso de que não mexe no caixa (tania-r14)', () => {
    estado.linhas = [linha({ pago_centavos: 0, a_pagar_centavos: 2100, pago_ate: null })]
    // jsdom não implementa <dialog>.showModal.
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
    render(<PainelAcerto />)
    fireEvent.click(screen.getByText('Marcar como pago'))
    expect(screen.getByText(/Pagar aqui não mexe no caixa do dia/)).toBeTruthy()
  })
})
