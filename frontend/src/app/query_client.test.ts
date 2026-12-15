// A faixa "N de M passos" do onboarding precisa andar quando o dono grava algo.
import { describe, expect, it } from 'vitest'
import { criarQueryClient } from './query_client'

describe('criarQueryClient', () => {
  it('uma gravação com sucesso invalida o onboarding', async () => {
    const qc = criarQueryClient()
    await qc.fetchQuery({ queryKey: ['onboarding'], queryFn: async () => ({ concluidas: 0 }) })
    expect(qc.getQueryState(['onboarding'])?.isInvalidated).toBe(false)
    await qc.getMutationCache().build(qc, { mutationFn: async () => 'ok' }).execute(undefined)
    expect(qc.getQueryState(['onboarding'])?.isInvalidated).toBe(true)
  })

  it('uma gravação que falha não mexe no onboarding', async () => {
    const qc = criarQueryClient()
    await qc.fetchQuery({ queryKey: ['onboarding'], queryFn: async () => ({}) })
    await qc
      .getMutationCache()
      .build(qc, {
        mutationFn: async () => {
          throw new Error('x')
        },
      })
      .execute(undefined)
      .catch(() => undefined)
    expect(qc.getQueryState(['onboarding'])?.isInvalidated).toBe(false)
  })
})
