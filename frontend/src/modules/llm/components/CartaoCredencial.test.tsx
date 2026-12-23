import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { CartaoCredencial } from './CartaoCredencial'

const mutateAsync = vi.fn().mockResolvedValue({})

vi.mock('../api', () => ({
  useAjustarCredencial: () => ({ mutateAsync, isPending: false }),
}))
vi.mock('@/shared/ui', async (original) => ({
  ...(await original<typeof import('@/shared/ui')>()),
  useToast: () => ({ mostrarToast: vi.fn() }),
}))

const estado = {
  configurada: true,
  provedor: null,
  criado_em: '2026-01-01T00:00:00Z',
  ativo: true,
  ultimos4: '1234',
  modelo_preferido: null,
  validada_em: null,
  atualizado_em: null,
}

describe('CartaoCredencial', () => {
  it('alterna o atendente pelo texto da linha, não só pelo interruptor', () => {
    render(<CartaoCredencial estado={estado} />)

    fireEvent.click(screen.getByText('Atendente ligado'))

    expect(mutateAsync).toHaveBeenCalledTimes(1)
    expect(mutateAsync.mock.calls[0]?.[0]).toMatchObject({ ativo: false })
    expect(screen.getByRole('switch', { name: 'Atendente ligado' })).toBeTruthy()
  })
})
