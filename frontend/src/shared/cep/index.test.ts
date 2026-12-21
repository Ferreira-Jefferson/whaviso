import { describe, expect, it, vi } from 'vitest'

const get = vi.fn()
vi.mock('@/shared/api_client', async (orig) => ({
  ...(await orig<typeof import('@/shared/api_client')>()),
  apiClient: { get: (...a: unknown[]) => get(...a) },
}))

import { ApiError } from '@/shared/api_client'
import { buscarCep, cepComOitoDigitos } from './index'

describe('cep', () => {
  it('só aceita 8 dígitos, com ou sem hífen', () => {
    expect(cepComOitoDigitos('01310-100')).toBe('01310100')
    expect(cepComOitoDigitos('0131')).toBeNull()
  })
  it('CEP inexistente (404) vira null; outro erro sobe', async () => {
    get.mockRejectedValueOnce(new ApiError('nao_encontrado', 'x', 404))
    expect(await buscarCep('99999999')).toBeNull()
    get.mockRejectedValueOnce(new ApiError('cep_indisponivel', 'x', 422))
    await expect(buscarCep('01310100')).rejects.toBeInstanceOf(ApiError)
  })
})
