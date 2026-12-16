// Zonas por raio e por polígono no caminho do pedido (verificação V1, fase 1 das personas).
// Prova de ponta a ponta na api: cadastra a zona, resolve o endereço, lança o pedido à mão, e confere a
// taxa, a zona gravada e o valor do motoboy que o despacho mostra. Também prova a cobrança por
// distância com raios concêntricos (ficha do Kenji). Roda no Postgres de teste; sem banco, pula.
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { criarCifra } from '@whaviso/shared/cifra'
import { poolApi, poolSuper } from '../../../../test/db'
import { verificadorFake } from '../../../../test/app'
import { construirApp } from '../../../app'
import { envSchema } from '../../../env'
import { criarPedidosRoutes } from '../routes'
import { despachoRoutes } from '../../despacho/routes'
import { zonasEntregaRoutes } from '../../zonas_entrega/routes'
import { chamar as chamarPedidos, como, corpoPadrao, encerrar, montarMundo, online, type Mundo } from './harness'

const d = online ? describe : describe.skip
if (!online) console.warn('[pedidos/zonas_area] banco inacessivel: integracao PULADA.')

// 0,009 grau de latitude vale cerca de 1 km.
const KM = 0.009

d('zona por raio, polígono e distância no pedido', () => {
  let m: Mundo
  let app: Awaited<ReturnType<typeof construirApp>>

  beforeAll(async () => {
    m = await montarMundo()
    const env = envSchema.parse({
      DATABASE_URL: 'postgres://ignorado',
      SUPABASE_URL: 'https://exemplo.supabase.co',
      APP_URL: 'http://localhost:5173',
      RATE_LIMIT_MAX: '100000',
    })
    app = await construirApp({
      env, pool: poolApi, logger: false, verificador: verificadorFake,
      modulos: [
        { prefixo: 'zonas', plugin: zonasEntregaRoutes },
        { prefixo: 'despacho', plugin: despachoRoutes },
        { prefixo: 'pedidos', plugin: criarPedidosRoutes(criarCifra('master-key-de-teste-pedidos-0123456789')) },
      ],
    })
    await app.ready()
  })
  afterAll(async () => {
    if (app) await app.close()
    if (m) await encerrar(m)
  })

  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- corpo JSON livre nos testes
  const api = async (metodo: 'GET' | 'POST', url: string, corpo?: unknown): Promise<{ status: number; corpo: any }> => {
    const res = await app.inject({
      method: metodo, url, headers: como(m.dono, m.A.loja),
      ...(corpo === undefined ? {} : { payload: corpo as object }),
    })
    return { status: res.statusCode, corpo: res.body ? res.json() : null }
  }

  const criarZona = async (corpo: Record<string, unknown>) => {
    const r = await api('POST', '/v1/zonas', { valor_motoboy_centavos: 0, ...corpo })
    expect(r.status, JSON.stringify(r.corpo)).toBe(201)
    return r.corpo as { id: string }
  }

  /** Endereço do cliente da loja A com coordenadas (como o simulador e a geocodificação gravam). */
  const endereco = async (bairro: string, lat: number, lng: number): Promise<string> =>
    (await poolSuper.query(
      `insert into public.enderecos (loja_id, cliente_id, logradouro, numero, bairro, lat, lng)
       values ($1,$2,'Rua do Teste','1',$3,$4,$5) returning id`,
      [m.A.loja, m.A.cliente, bairro, lat, lng],
    )).rows[0].id

  const resolver = async (bairro: string, lat: number, lng: number) => (await api('POST', '/v1/zonas/resolver', { bairro, lat, lng })).corpo

  /** Lança o pedido como o dono faz: a taxa sugerida pelo resolver, o endereço escolhido. */
  async function lancar(enderecoId: string, taxa: number) {
    const r = await chamarPedidos(m, m.dono, m.A.loja, 'POST', '/', corpoPadrao(m.A, { endereco_id: enderecoId, taxa_entrega_centavos: taxa }))
    expect(r.status, JSON.stringify(r.corpo)).toBe(201)
    const id = r.corpo.id as string
    expect((await chamarPedidos(m, m.dono, m.A.loja, 'POST', `/${id}/status`, { para: 'em_preparo' })).status).toBe(200)
    expect((await chamarPedidos(m, m.dono, m.A.loja, 'POST', `/${id}/status`, { para: 'pronto' })).status).toBe(200)
    const detalhe = (await chamarPedidos(m, m.dono, m.A.loja, 'GET', `/${id}`)).corpo
    const painel = (await api('GET', '/v1/despacho')).corpo
    const pronto = (painel.pedidos_prontos as Array<Record<string, unknown>>).find((p) => p.pedido_id === id)
    expect(pronto, 'o pedido pronto aparece no despacho').toBeTruthy()
    const zonaId = (await poolSuper.query('select zona_id from public.pedidos where id = $1', [id])).rows[0].zona_id as string | null
    return { id, detalhe, pronto: pronto!, zonaId }
  }

  describe('raio (Cida, Patrícia e Kenji)', () => {
    const centro = { lat: -23.55, lng: -46.63 }
    let zonaRaio = ''

    beforeAll(async () => {
      zonaRaio = (await criarZona({
        tipo: 'raio', nome: 'Raio 4 km', centro, metros: 4000, taxa_cliente_centavos: 1100, valor_motoboy_centavos: 700,
      })).id
    })

    it('endereço dentro do raio: o resolver dá a taxa, o pedido grava a zona e o motoboy recebe o valor dela', async () => {
      const r = await resolver('Sítio Novo', centro.lat + 1 * KM, centro.lng)
      expect(r).toMatchObject({ fora_da_area: false, zona_id: zonaRaio, taxa_cliente_centavos: 1100, valor_motoboy_centavos: 700 })
      const p = await lancar(await endereco('Sítio Novo', centro.lat + 1 * KM, centro.lng), r.taxa_cliente_centavos)
      expect(p.zonaId).toBe(zonaRaio)
      expect(p.detalhe.taxa_entrega_centavos).toBe(1100)
      expect(p.detalhe.total_centavos).toBe(p.detalhe.subtotal_centavos + 1100)
      expect(p.pronto).toMatchObject({ zona_id: zonaRaio, zona_nome: 'Raio 4 km', valor_motoboy_centavos: 700, fora_da_area: false })
    })

    it('endereço fora do raio: o resolver avisa fora da área, o pedido fica sem zona e o despacho marca fora da área', async () => {
      const r = await resolver('Sítio Longe', centro.lat + 6 * KM, centro.lng)
      expect(r).toEqual({ fora_da_area: true })
      const p = await lancar(await endereco('Sítio Longe', centro.lat + 6 * KM, centro.lng), 0)
      expect(p.zonaId).toBeNull()
      expect(p.detalhe.fora_da_area).toBe(true)
      expect(p.pronto).toMatchObject({ zona_id: null, valor_motoboy_centavos: 0, fora_da_area: true })
    })

    it('na borda de 4 km: dentro aos 3,9 km e fora aos 4,1 km', async () => {
      expect((await resolver('Borda', centro.lat + 3.9 * KM, centro.lng)).fora_da_area).toBe(false)
      expect((await resolver('Borda', centro.lat + 4.1 * KM, centro.lng)).fora_da_area).toBe(true)
    })

    it('zona desativada deixa de cobrir o endereço', async () => {
      const z = await criarZona({ tipo: 'raio', nome: 'Raio temporário', centro: { lat: 40, lng: 40 }, metros: 1000, taxa_cliente_centavos: 300 })
      expect((await resolver('X', 40, 40)).fora_da_area).toBe(false)
      expect((await api('POST', `/v1/zonas/${z.id}/desativar`)).status).toBe(200)
      expect((await resolver('X', 40, 40)).fora_da_area).toBe(true)
    })
  })

  describe('polígono (Cida)', () => {
    const c = { lat: -22.9, lng: -43.2 }
    const quadrado = {
      type: 'Polygon',
      coordinates: [[
        [c.lng - 0.02, c.lat - 0.02], [c.lng + 0.02, c.lat - 0.02], [c.lng + 0.02, c.lat + 0.02], [c.lng - 0.02, c.lat + 0.02], [c.lng - 0.02, c.lat - 0.02],
      ]],
    }
    let zonaPoli = ''

    beforeAll(async () => {
      zonaPoli = (await criarZona({
        tipo: 'poligono', nome: 'Região Norte', area: quadrado, taxa_cliente_centavos: 900, valor_motoboy_centavos: 400,
      })).id
    })

    it('endereço dentro do polígono: taxa, zona gravada e valor do motoboy certos', async () => {
      const r = await resolver('Morro Alto', c.lat + 0.01, c.lng - 0.01)
      expect(r).toMatchObject({ fora_da_area: false, zona_id: zonaPoli, taxa_cliente_centavos: 900, valor_motoboy_centavos: 400 })
      const p = await lancar(await endereco('Morro Alto', c.lat + 0.01, c.lng - 0.01), r.taxa_cliente_centavos)
      expect(p.zonaId).toBe(zonaPoli)
      expect(p.detalhe.total_centavos).toBe(p.detalhe.subtotal_centavos + 900)
      expect(p.pronto).toMatchObject({ zona_id: zonaPoli, zona_nome: 'Região Norte', valor_motoboy_centavos: 400, fora_da_area: false })
    })

    it('endereço fora do polígono: fora da área, sem zona e sem valor de motoboy', async () => {
      const r = await resolver('Morro Alto', c.lat, c.lng + 0.1)
      expect(r).toEqual({ fora_da_area: true })
      const p = await lancar(await endereco('Morro Alto', c.lat, c.lng + 0.1), 0)
      expect(p.zonaId).toBeNull()
      expect(p.detalhe.fora_da_area).toBe(true)
      expect(p.pronto).toMatchObject({ valor_motoboy_centavos: 0, fora_da_area: true })
    })

    it('o bairro cadastrado vence o polígono que contém o ponto', async () => {
      const bairro = await criarZona({ tipo: 'bairro', nome: 'Morro Alto', bairro: 'Morro Alto', taxa_cliente_centavos: 2000, valor_motoboy_centavos: 1000 })
      const r = await resolver('Morro Alto', c.lat, c.lng)
      expect(r).toMatchObject({ zona_id: bairro.id, taxa_cliente_centavos: 2000 })
      await api('POST', `/v1/zonas/${bairro.id}/desativar`)
    })
  })

  describe('distância (Kenji): faixas de raios concêntricos', () => {
    const o = { lat: -3.1, lng: -60.02 }

    beforeAll(async () => {
      await criarZona({ tipo: 'raio', nome: 'Faixa até 2 km', centro: o, metros: 2000, taxa_cliente_centavos: 500, valor_motoboy_centavos: 300 })
      await criarZona({ tipo: 'raio', nome: 'Faixa até 5 km', centro: o, metros: 5000, taxa_cliente_centavos: 900, valor_motoboy_centavos: 500 })
      await criarZona({ tipo: 'raio', nome: 'Faixa até 8 km', centro: o, metros: 8000, taxa_cliente_centavos: 1400, valor_motoboy_centavos: 800 })
    })

    it.each([
      [1, 'Faixa até 2 km', 500, 300],
      [3.5, 'Faixa até 5 km', 900, 500],
      [6.5, 'Faixa até 8 km', 1400, 800],
    ])('a %s km da origem cobra a faixa certa', async (km, nome, taxa, moto) => {
      const r = await resolver('Bairro Sem Zona', o.lat + km * KM, o.lng)
      expect(r).toMatchObject({ fora_da_area: false, nome, taxa_cliente_centavos: taxa, valor_motoboy_centavos: moto })
      const p = await lancar(await endereco('Bairro Sem Zona', o.lat + km * KM, o.lng), r.taxa_cliente_centavos)
      expect(p.pronto).toMatchObject({ zona_nome: nome, valor_motoboy_centavos: moto })
    })

    it('além da última faixa fica fora da área', async () => {
      expect((await resolver('Bairro Sem Zona', o.lat + 9 * KM, o.lng)).fora_da_area).toBe(true)
    })

    it('limite atual: com zona de bairro cadastrada, o bairro vence e a distância não muda o preço', async () => {
      const b = await criarZona({ tipo: 'bairro', nome: 'Jardim Grande', bairro: 'Jardim Grande', taxa_cliente_centavos: 700, valor_motoboy_centavos: 350 })
      const perto = await resolver('Jardim Grande', o.lat + 1 * KM, o.lng)
      const longe = await resolver('Jardim Grande', o.lat + 6.5 * KM, o.lng)
      expect(perto).toMatchObject({ zona_id: b.id, taxa_cliente_centavos: 700 })
      expect(longe).toMatchObject({ zona_id: b.id, taxa_cliente_centavos: 700 })
      await api('POST', `/v1/zonas/${b.id}/desativar`)
    })
  })
})
