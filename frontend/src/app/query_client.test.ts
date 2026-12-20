// A faixa "N de M passos" do onboarding precisa andar quando o dono grava algo.
import { describe, expect, it } from 'vitest'
import { ApiError } from '@/shared/api_client'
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

describe('403 reconsulta o acesso (marcos-r14-001)', () => {
  it('um 403 de outra tela invalida as lojas e a grade de permissões', async () => {
    const qc = criarQueryClient()
    await qc.fetchQuery({ queryKey: ['lojas'], queryFn: async () => [] })
    await qc.fetchQuery({ queryKey: ['lojas', 'minhas-permissoes'], queryFn: async () => ({}) })
    await qc
      .fetchQuery({
        queryKey: ['relatorios'],
        retry: false,
        queryFn: async () => {
          throw new ApiError('forbidden', 'sem permissão', 403)
        },
      })
      .catch(() => undefined)
    expect(qc.getQueryState(['lojas'])?.isInvalidated).toBe(true)
    expect(qc.getQueryState(['lojas', 'minhas-permissoes'])?.isInvalidated).toBe(true)
  })

  it('um 403 da própria grade não gera laço', async () => {
    const qc = criarQueryClient()
    await qc.fetchQuery({ queryKey: ['lojas'], queryFn: async () => [] })
    await qc
      .fetchQuery({
        queryKey: ['lojas', 'minhas-permissoes'],
        retry: false,
        queryFn: async () => {
          throw new ApiError('forbidden', 'sem loja', 403)
        },
      })
      .catch(() => undefined)
    expect(qc.getQueryState(['lojas'])?.isInvalidated).toBe(false)
  })
})
