// cida-l12-geocodifica-duas-vezes: o mesmo endereço na mesma conversa chama o geocodificador uma vez.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ClienteMapas } from '@whaviso/shared/clientes'
import type { Logger } from '@whaviso/shared/logger'
import { comLogGeocodificador, geocodificarComCache, limparGeocache } from './geocache'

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

describe('comLogGeocodificador', () => {
  it('loga cada chamada real só com ids, sem endereço nem coordenada', async () => {
    limparGeocache()
    const { mapas, geocodificar } = mapasCom(ok)
    const info = vi.fn()
    const envolvido = comLogGeocodificador(mapas, { info } as unknown as Logger, 'loja1', 'conv1')
    await geocodificarComCache('loja1', envolvido, 'Rua Secreta, 10')
    await geocodificarComCache('loja1', envolvido, 'Rua Secreta, 10') // cache: não chama
    expect(geocodificar).toHaveBeenCalledTimes(1)
    expect(info).toHaveBeenCalledTimes(1)
    const registro = JSON.stringify(info.mock.calls[0])
    expect(registro).toContain('geocodificador.chamada')
    expect(registro).toContain('conv1')
    expect(registro).not.toContain('Secreta')
    expect(registro).not.toContain('-23.5')
  })
})
