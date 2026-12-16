// 403 mostra "Sem permissão" com o texto padrão, igual às outras telas do console.
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { QueryClientProvider, useQuery } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/shared/api_client'
import { criarQueryClient } from '@/app/query_client'
import { AreaErro } from './AreaErro'

afterEach(cleanup)

function Tela({ status }: { status: number }) {
  const q = useQuery({
    queryKey: ['cobranca-teste'],
    retry: false,
    queryFn: async () => {
      throw new ApiError(status === 403 ? 'proibido' : 'falha', 'erro', status)
    },
  })
  return q.isError ? <AreaErro erro={q.error} aoTentarDeNovo={vi.fn()} /> : null
}

function montar(status: number) {
  render(
    <QueryClientProvider client={criarQueryClient()}>
      <Tela status={status} />
    </QueryClientProvider>,
  )
}

describe('AreaErro (cobrança)', () => {
  it('403 mostra Sem permissão, sem botão de tentar de novo e sem título próprio', async () => {
    montar(403)
    await waitFor(() => expect(screen.getByText('Sem permissão')).toBeTruthy())
    expect(screen.queryByText(/Acesso restrito/)).toBeNull()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('outro erro oferece tentar de novo', async () => {
    montar(500)
    await waitFor(() => expect(screen.getByRole('button')).toBeTruthy())
    expect(screen.queryByText('Sem permissão')).toBeNull()
  })
})
