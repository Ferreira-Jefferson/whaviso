// cida-l12-geocodifica-duas-vezes: o mesmo endereço na mesma conversa chama o geocodificador uma vez.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ClienteMapas } from '@whaviso/shared/clientes'
import { geocodificarComCache, limparGeocache } from './geocache'

const ok = { ok: true, valor: { lat: -23.5, lng: -46.6 } }

function mapasCom(resposta: unknown) {
  const geocodificar = vi.fn(async () => resposta)
  return { mapas: { geocodificar } as unknown as ClienteMapas, geocodificar }
}

describe('geocodificarComCache', () => {
  beforeEach(limparGeocache)

  it('reaproveita o resultado do mesmo endereço', async () => {
    const { mapas, geocodificar } = mapasCom(ok)
    const a = await geocodificarComCache('l1', mapas, 'Rua A, 10, Brasil')
    const b = await geocodificarComCache('l1', mapas, 'Rua A, 10, Brasil')
    expect(geocodificar).toHaveBeenCalledTimes(1)
    expect(b).toEqual(a)
  })

  it('a mesma consulta em outra loja não reaproveita', async () => {
    const { mapas, geocodificar } = mapasCom(ok)
    await geocodificarComCache('l1', mapas, 'Rua A, 10')
    await geocodificarComCache('l2', mapas, 'Rua A, 10')
    expect(geocodificar).toHaveBeenCalledTimes(2)
  })

  it('endereço diferente consulta de novo', async () => {
    const { mapas, geocodificar } = mapasCom(ok)
    await geocodificarComCache('l1', mapas, 'Rua A, 10')
    await geocodificarComCache('l1', mapas, 'Rua B, 20')
    expect(geocodificar).toHaveBeenCalledTimes(2)
  })

  it('não guarda falha: a próxima chamada tenta de novo', async () => {
    const { mapas, geocodificar } = mapasCom({ ok: false })
    await geocodificarComCache('l1', mapas, 'Rua A, 10')
    await geocodificarComCache('l1', mapas, 'Rua A, 10')
    expect(geocodificar).toHaveBeenCalledTimes(2)
  })

  it('o resultado expira depois do TTL', async () => {
    const { mapas, geocodificar } = mapasCom(ok)
    await geocodificarComCache('l1', mapas, 'Rua A, 10', 0)
    await geocodificarComCache('l1', mapas, 'Rua A, 10', 31 * 60 * 1000)
    expect(geocodificar).toHaveBeenCalledTimes(2)
  })
})
