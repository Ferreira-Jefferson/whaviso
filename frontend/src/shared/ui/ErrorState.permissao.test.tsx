// tania-r7v-20: todo 403 mostra "Sem permissão", nunca "O servidor não respondeu".
import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'
import { ApiError } from '../api_client'
import { ErrorState } from './ErrorState'

function Tela({ erro }: { erro: Error }) {
  const q = useQuery({
    queryKey: ['tela', erro.message],
    retry: false,
    queryFn: () => Promise.reject(erro),
  })
  return q.isError ? <ErrorState aoTentarDeNovo={() => void q.refetch()} /> : <p>carregando</p>
}

function montar(erro: Error) {
  const qc = new QueryClient()
  return render(
    <QueryClientProvider client={qc}>
      <Tela erro={erro} />
    </QueryClientProvider>,
  )
}

describe('ErrorState com erro de permissão', () => {
  it('403 diz que falta permissão, sem culpar o servidor e sem botão de tentar de novo', async () => {
    montar(new ApiError('proibido', '403 qualquer', 403))
    expect(await screen.findByText('Sem permissão')).toBeTruthy()
    expect(screen.queryByText(/O servidor não respondeu/)).toBeNull()
    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).toBeNull()
  })

  it('500 segue com a mensagem de erro do servidor e o botão', async () => {
    montar(new ApiError('erro_interno', '500 qualquer', 500))
    expect(await screen.findByText('Não foi possível carregar')).toBeTruthy()
    expect(screen.getByText(/O servidor não respondeu/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy()
  })
})
