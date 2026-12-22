// Pedido lançado à mão com endereço sem lat/lng (item cida-l7-mao-sem-coordenada). O servidor acha o
// ponto do endereço quando a loja tem zona por raio e cobra a taxa certa; sem ponto, avisa em vez de
// cobrar R$ 0 calado; loja com zona por bairro continua igual. O mapa é o falso: sem rede.
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { criarCifra } from '@whaviso/shared/cifra'
import { FakeClienteMapas } from '@whaviso/shared/clientes'
import { poolApi, poolSuper } from '../../../../test/db'
import { verificadorFake } from '../../../../test/app'
import { construirApp } from '../../../app'
import { envSchema } from '../../../env'
import { criarPedidosRoutes } from '../routes'
import { criarZonasEntregaRoutes } from '../../zonas_entrega/routes'
import { como, corpoPadrao, encerrar, montarMundo, online, type Mundo } from './harness'

const d = online ? describe : describe.skip
if (!online) console.warn('[pedidos/zonas_mao_sem_coordenada] banco inacessivel: integracao PULADA.')

const KM = 0.009 // 0,009 grau de latitude vale cerca de 1 km
const centro = { lat: -23.55, lng: -46.63 }

// Texto que o servidor manda ao provedor: logradouro, numero, bairro, "Brasil".
const consulta = (rua: string, bairro: string) => `${rua}, 1, ${bairro}, Brasil`

d('pedido à mão sem coordenada em loja com zona por raio', { timeout: 30_000 }, () => {
  let m: Mundo
  let app: Awaited<ReturnType<typeof construirApp>>
  const mapas = new FakeClienteMapas({
    enderecos: {
      [consulta('Rua Perto', 'Sítio Novo')]: { lat: centro.lat + 1 * KM, lng: centro.lng },
      [consulta('Rua Longe', 'Sítio Novo')]: { lat: centro.lat + 9 * KM, lng: centro.lng },
    },
  })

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
        { prefixo: 'zonas', plugin: criarZonasEntregaRoutes(mapas) },
        { prefixo: 'pedidos', plugin: criarPedidosRoutes(criarCifra('master-key-de-teste-pedidos-0123456789'), mapas) },
      ],
    })
    await app.ready()
  })
  afterAll(async () => {
    if (app) await app.close()
    if (m) await encerrar(m)
  })

  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- corpo JSON livre nos testes
  const api = async (url: string, corpo: unknown): Promise<{ status: number; corpo: any }> => {
    const res = await app.inject({ method: 'POST', url, headers: como(m.dono, m.A.loja), payload: corpo as object })
    return { status: res.statusCode, corpo: res.body ? res.json() : null }
  }

  /** Endereço do cliente SEM coordenada, como o pedido à mão grava. */
  const enderecoSemPonto = async (rua: string, bairro: string): Promise<string> =>
    (await poolSuper.query(
      `insert into public.enderecos (loja_id, cliente_id, logradouro, numero, bairro) values ($1,$2,$3,'1',$4) returning id`,
      [m.A.loja, m.A.cliente, rua, bairro],
    )).rows[0].id

  const zonaDoPedido = async (id: string) =>
    (await poolSuper.query('select zona_id from public.pedidos where id = $1', [id])).rows[0].zona_id as string | null

  let zonaRaio = ''
  beforeAll(async () => {
    const r = await api('/v1/zonas', {
      tipo: 'raio', nome: 'Raio 4 km', centro, metros: 4000, taxa_cliente_centavos: 1100, valor_motoboy_centavos: 700,
    })
    expect(r.status, JSON.stringify(r.corpo)).toBe(201)
    zonaRaio = r.corpo.id
  })

  it('dentro do raio: o resolver acha a zona pelo endereço salvo e o pedido grava a zona', async () => {
    const id = await enderecoSemPonto('Rua Perto', 'Sítio Novo')
    const r = await api('/v1/zonas/resolver', { endereco_id: id })
    expect(r.corpo).toMatchObject({ fora_da_area: false, zona_id: zonaRaio, taxa_cliente_centavos: 1100, valor_motoboy_centavos: 700 })
    const p = await api('/v1/pedidos', corpoPadrao(m.A, { endereco_id: id, taxa_entrega_centavos: 1100 }))
    expect(p.status, JSON.stringify(p.corpo)).toBe(201)
    expect(await zonaDoPedido(p.corpo.id)).toBe(zonaRaio)
    expect(p.corpo.taxa_entrega_centavos).toBe(1100)
  })

  it('a primeira geocodificação grava lat/lng no endereço e a segunda consulta não chama o mapa (cida-l12)', async () => {
    const id = await enderecoSemPonto('Rua Perto', 'Sítio Novo')
    const antes = mapas.chamadas.length
    const r1 = await api('/v1/zonas/resolver', { endereco_id: id })
    expect(r1.corpo).toMatchObject({ fora_da_area: false, zona_id: zonaRaio })
    expect(mapas.chamadas.length).toBe(antes + 1)
    const { rows } = await poolSuper.query('select lat::float8 as lat, lng::float8 as lng, geocodificado_em from public.enderecos where id = $1', [id])
    expect(rows[0].lat).toBeCloseTo(centro.lat + 1 * KM, 5)
    expect(rows[0].lng).toBeCloseTo(centro.lng, 5)
    expect(rows[0].geocodificado_em).not.toBeNull()
    // Resolver de novo e lançar o pedido usam o ponto gravado: nenhuma consulta nova ao provedor.
    expect((await api('/v1/zonas/resolver', { endereco_id: id })).corpo).toMatchObject({ zona_id: zonaRaio })
    const pedido = await api('/v1/pedidos', corpoPadrao(m.A, { endereco_id: id, taxa_entrega_centavos: 1100 }))
    expect(pedido.status, JSON.stringify(pedido.corpo)).toBe(201)
    expect(await zonaDoPedido(pedido.corpo.id)).toBe(zonaRaio)
    expect(mapas.chamadas.length).toBe(antes + 1)
  })

  it('dentro do raio: o resolver também aceita o endereço digitado, ainda não salvo', async () => {
    const r = await api('/v1/zonas/resolver', { endereco: { logradouro: 'Rua Perto', numero: '1', bairro: 'Sítio Novo' } })
    expect(r.corpo).toMatchObject({ fora_da_area: false, zona_id: zonaRaio, taxa_cliente_centavos: 1100 })
  })

  it('fora do raio: fica fora da área, sem zona, e não é "sem coordenada"', async () => {
    const id = await enderecoSemPonto('Rua Longe', 'Sítio Novo')
    const r = await api('/v1/zonas/resolver', { endereco_id: id })
    expect(r.corpo).toEqual({ fora_da_area: true })
    const p = await api('/v1/pedidos', corpoPadrao(m.A, { endereco_id: id, taxa_entrega_centavos: 0 }))
    expect(p.status, JSON.stringify(p.corpo)).toBe(201)
    expect(await zonaDoPedido(p.corpo.id)).toBeNull()
    expect(p.corpo.fora_da_area).toBe(true)
  })

  it('endereço que o mapa não acha: avisa "sem coordenada" em vez de cobrar R$ 0 calado', async () => {
    const id = await enderecoSemPonto('Rua Que Não Existe', 'Sítio Novo')
    const r = await api('/v1/zonas/resolver', { endereco_id: id })
    expect(r.corpo).toEqual({ fora_da_area: true, sem_coordenada: true })
  })

  it('endereço de outra loja não resolve', async () => {
    const r = await api('/v1/zonas/resolver', { endereco_id: '99999999-9999-4999-8999-999999999999' })
    expect(r.status).toBe(404)
  })

  it('zona por bairro continua igual: casa pelo bairro e nem chama o mapa', async () => {
    const antes = mapas.chamadas.length
    const z = await api('/v1/zonas', { tipo: 'bairro', nome: 'Vila Bairro', bairro: 'Vila Bairro', taxa_cliente_centavos: 600, valor_motoboy_centavos: 300 })
    expect(z.status).toBe(201)
    const id = await enderecoSemPonto('Rua Qualquer', 'Vila Bairro')
    const r = await api('/v1/zonas/resolver', { endereco_id: id })
    expect(r.corpo).toMatchObject({ fora_da_area: false, zona_id: z.corpo.id, taxa_cliente_centavos: 600 })
    const p = await api('/v1/pedidos', corpoPadrao(m.A, { endereco_id: id, taxa_entrega_centavos: 600 }))
    expect(p.status).toBe(201)
    expect(await zonaDoPedido(p.corpo.id)).toBe(z.corpo.id)
    expect(mapas.chamadas.length).toBe(antes)
  })

  it('por bairro apenas, sem zona de área ativa: não chama o mapa (loja só com bairros)', async () => {
    await api(`/v1/zonas/${zonaRaio}/desativar`, {})
    const antes = mapas.chamadas.length
    const id = await enderecoSemPonto('Rua Perto', 'Bairro Sem Zona')
    const r = await api('/v1/zonas/resolver', { endereco_id: id })
    expect(r.corpo).toEqual({ fora_da_area: true })
    expect(mapas.chamadas.length).toBe(antes)
  })
})
