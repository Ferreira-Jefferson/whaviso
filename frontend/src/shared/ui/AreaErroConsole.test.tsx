// 403 não oferece nova tentativa e aceita texto próprio; os outros erros oferecem.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api_client'
import { AreaErroConsole } from './AreaErroConsole'

afterEach(cleanup)

const proibido = new ApiError('proibido', 'erro', 403)

describe('AreaErroConsole', () => {
  it('403 mostra o texto padrão, sem botão de tentar de novo', () => {
    render(<AreaErroConsole erro={proibido} aoTentarDeNovo={vi.fn()} />)
    expect(screen.getByText('Acesso restrito à equipe Whaviso')).toBeTruthy()
    expect(screen.getByText(/Este console é só para operadores/)).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('403 aceita título e descrição próprios', () => {
    render(<AreaErroConsole erro={proibido} semPermissao={{ titulo: 'Sem permissão', descricao: 'Falta o cargo.' }} />)
    expect(screen.getByText('Sem permissão')).toBeTruthy()
    expect(screen.getByText('Falta o cargo.')).toBeTruthy()
    expect(screen.queryByText(/Acesso restrito/)).toBeNull()
  })

  it('outro erro oferece tentar de novo', () => {
    const tentar = vi.fn()
    render(<AreaErroConsole erro={new ApiError('falha', 'erro', 500)} aoTentarDeNovo={tentar} semPermissao={{ descricao: 'x' }} />)
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(tentar).toHaveBeenCalledTimes(1)
    expect(screen.queryByText('x')).toBeNull()
  })
})
