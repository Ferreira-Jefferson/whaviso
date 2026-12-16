// Embedding de laboratório: só com LABORATORIO_PERSONAS=1 fora de produção. Sem rede e sem banco.
import { describe, expect, it, vi } from 'vitest'
import type { Logger } from '@whaviso/shared/logger'
import { criarClienteEmbeddingsProducao } from './producao'

const logger = { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() } as unknown as Logger
const exec = { query: vi.fn(async () => ({ rows: [] })) } as never
const escopo = { tipo: 'loja', id: '00000000-0000-0000-0000-000000000001' } as never

describe('embedding de produção: laboratório', () => {
  it('com a variável, devolve 1536 dimensões sem rede e sem OPEN_ROUTER', async () => {
    const rede = vi.spyOn(globalThis, 'fetch')
    const r = await criarClienteEmbeddingsProducao({ logger }, { LABORATORIO_PERSONAS: '1' }).embutir({ exec, escopo, textos: ['bolo de cenoura'] })
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.valor.vetores[0]).toHaveLength(1536)
    expect(rede).not.toHaveBeenCalled()
  })

  it('sem a variável (ou em produção), o provedor real exige a chave da plataforma e falha fechado', async () => {
    delete process.env.OPEN_ROUTER
    for (const env of [{}, { LABORATORIO_PERSONAS: '1', NODE_ENV: 'production' }]) {
      const r = await criarClienteEmbeddingsProducao({ logger }, env).embutir({ exec, escopo, textos: ['x'] })
      expect(r.ok).toBe(false)
    }
  })
})
