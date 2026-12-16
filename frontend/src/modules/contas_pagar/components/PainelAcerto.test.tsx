// cida-r7v-07: data inicial depois da final mostra o aviso do período, nunca "O servidor não respondeu".
// Erro 4xx da api mostra o motivo real que ela devolve.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/shared/api_client'

const estado = vi.hoisted(() => ({ erro: null as unknown, ligados: [] as boolean[] }))
vi.mock('../api', () => ({
  useAcertoPeriodo: (_de: string, _ate: string, ligado = true) => {
    estado.ligados.push(ligado)
    return {
      isPending: false, isSuccess: false, refetch: vi.fn(), data: undefined,
      isError: ligado && estado.erro !== null, error: ligado ? estado.erro : null,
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
  estado.erro = null
  estado.ligados = []
})

describe('PainelAcerto: período e erro', () => {
  it('data inicial depois da final: avisa e não chama a api', () => {
    render(<PainelAcerto />)
    const de = document.getElementById('acerto-de') as HTMLInputElement
    fireEvent.change(de, { target: { value: '2099-12-31' } })
    expect(screen.getByText('A data inicial não pode ser depois da final.')).toBeTruthy()
    expect(estado.ligados.at(-1)).toBe(false)
    expect(screen.queryByText(/O servidor não respondeu/)).toBeNull()
  })

  it('erro 4xx mostra o motivo da api, não "O servidor não respondeu"', () => {
    estado.erro = new ApiError('periodo_invalido', 'O período passa de 93 dias', 422)
    render(<PainelAcerto />)
    expect(screen.getByText('O período passa de 93 dias')).toBeTruthy()
    expect(screen.queryByText(/O servidor não respondeu/)).toBeNull()
  })

  it('erro de servidor segue com o texto de nova tentativa', () => {
    estado.erro = new ApiError('interno', 'x', 500)
    render(<PainelAcerto />)
    expect(screen.getByText(/O servidor não respondeu/)).toBeTruthy()
  })
})
