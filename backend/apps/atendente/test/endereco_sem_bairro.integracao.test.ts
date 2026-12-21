// Migration 0167: o logradouro antigo perde o bairro digitado junto da rua, e a coordenada continua valendo.
import { readFileSync } from 'node:fs'
import { afterAll, afterEach, describe, expect, it } from 'vitest'
import { semBairroNoLogradouro } from '@whaviso/shared/texto'
import { bancoAcessivel, fecharPools, limpar, poolSuper, semear } from './db'

const online = await bancoAcessivel()
const MIGRATION = readFileSync(new URL('../../../supabase/migrations/0167_endereco_logradouro_sem_bairro.sql', import.meta.url), 'utf8')

const cenarios: string[] = []
afterEach(async () => {
  while (cenarios.length) await limpar(cenarios.pop()!)
})
afterAll(fecharPools)

const CASOS: ReadonlyArray<[string, string]> = [
  ['Rua Doutor Zuquim 100, Limão', 'Limão'],
  ['Rua Doutor Zuquim, Limão 100', 'Limao'],
  ['rua doutor zuquim 100 - LIMÃO', 'Limão'],
  ['Rua Doutor Zuquim 100 Limão', 'Limão'],
  ['Rua do Limão 50', 'Limão'],
  ['Rua do Limão 50, Limão', 'Limão'],
  ['Rua A, Limãozinho', 'Limão'],
  ['Limão', 'Limão'],
]

describe.skipIf(!online)('migration 0167: endereco_sem_bairro', () => {
  it('a função SQL e o helper do código dão o mesmo resultado', async () => {
    for (const [rua, bairro] of CASOS) {
      const r = await poolSuper.query('select public.endereco_sem_bairro($1, $2) as v', [rua, bairro])
      expect(r.rows[0].v, rua).toBe(semBairroNoLogradouro(rua, bairro))
    }
  })

  it('limpa o endereço antigo e mantém a coordenada', async () => {
    const c = await semear()
    cenarios.push(c.contaId)
    await poolSuper.query(
      `update public.enderecos set logradouro = 'Rua Doutor Zuquim 100, Limão', bairro = 'Limão',
              lat = -23.5, lng = -46.7, geocodificado_em = now() where id = $1`,
      [c.enderecoId],
    )
    await poolSuper.query(MIGRATION)
    const r = await poolSuper.query('select logradouro, bairro, lat, geocodificado_em from public.enderecos where id = $1', [c.enderecoId])
    expect(r.rows[0]).toMatchObject({ logradouro: 'Rua Doutor Zuquim 100', bairro: 'Limão' })
    expect(Number(r.rows[0].lat)).toBe(-23.5)
    expect(r.rows[0].geocodificado_em).not.toBeNull()
  })
})
