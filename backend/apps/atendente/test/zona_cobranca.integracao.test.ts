// O atendente do WhatsApp casa a zona por bairro, raio e polígono, na ordem que a loja escolheu
// (cida-l7-atendente-zona-bairro, kenji-l7-bairro-raio). Prova pelo motor real, sob o role
// whaviso_atendente: o pedido grava a taxa e a zona certas. Geocodificador falso, sem rede.
import { afterAll, afterEach, describe, expect, it } from 'vitest'
import { FakeClienteMapas } from '@whaviso/shared/clientes'
import { criarLogger } from '@whaviso/shared/logger'
import { limparGeocache } from '../src/modules/motor_fluxo/geocache'
import { criarPixDecifra, criarRegistry, processarProximaMensagem, type DepsMotor } from '../src/modules/motor_fluxo'
import {
  bancoAcessivel, fecharPools, inserirEntrada, lerEnderecos, lerPedidos, limpar, MASTER_KEY, poolAtendente, poolSuper, semear,
  type Cenario,
} from './db'

const online = await bancoAcessivel()
const logger = criarLogger('atendente-teste', 'silent')
const registry = criarRegistry()
const pixDecifra = criarPixDecifra(MASTER_KEY)

// 0,009 grau de latitude vale cerca de 1 km.
const KM = 0.009
const centro = { lat: -23.55, lng: -46.63 }
const dentro = { lat: centro.lat + 1 * KM, lng: centro.lng }
const longe = { lat: centro.lat + 9 * KM, lng: centro.lng }

const cenarios: string[] = []
afterEach(async () => {
  while (cenarios.length) await limpar(cenarios.pop()!)
})
afterAll(fecharPools)

async function turno(c: Cenario, tipo: 'texto' | 'interativo', conteudo: string, mapas: FakeClienteMapas | null): Promise<void> {
  await inserirEntrada(c, tipo, conteudo)
  const deps: DepsMotor = { pool: poolAtendente, logger, registry, conversaId: c.conversaId, pixDecifra, mapas }
  expect(await processarProximaMensagem(deps)).toBe('processada')
}

/** Dialogo feliz com o último endereço até o pedido criado. */
async function pedir(c: Cenario, mapas: FakeClienteMapas | null = null) {
  await turno(c, 'texto', 'oi', mapas)
  await turno(c, 'texto', '1', mapas)
  await turno(c, 'texto', '1', mapas)
  await turno(c, 'texto', '2', mapas)
  await turno(c, 'texto', '0', mapas)
  await turno(c, 'interativo', 'conf:ok', mapas)
  await turno(c, 'interativo', 'end:ultimo', mapas)
  await turno(c, 'interativo', 'pag:pix', mapas)
  return lerPedidos(c.lojaId)
}

async function cenario(o: { bairro: string; modo?: 'bairro' | 'distancia'; ponto?: { lat: number; lng: number }; zonas: Array<Record<string, unknown>> }) {
  const c = await semear({ bairro: o.bairro })
  cenarios.push(c.contaId)
  if (o.modo) await poolSuper.query(`update public.lojas set zona_cobranca = $2 where id = $1`, [c.lojaId, o.modo])
  if (o.ponto) await poolSuper.query(`update public.enderecos set lat = $2, lng = $3 where id = $1`, [c.enderecoId, o.ponto.lat, o.ponto.lng])
  for (const z of o.zonas) {
    await poolSuper.query(
      `insert into public.zonas_entrega (loja_id, nome, tipo, bairro, area, taxa_cliente_centavos)
       values ($1,$2,$3::tipo_zona,$4,$5::jsonb,$6)`,
      [c.lojaId, z.nome, z.tipo, z.bairro ?? null, z.area ? JSON.stringify(z.area) : null, z.taxa],
    )
  }
  return c
}

const zBairro = { nome: 'Moema', tipo: 'bairro', bairro: 'Moema', taxa: 700 }
const zRaio = { nome: 'Raio 4 km', tipo: 'raio', area: { centro, metros: 4000 }, taxa: 1100 }
const zPoligono = {
  nome: 'Quadra',
  tipo: 'poligono',
  taxa: 1500,
  area: {
    type: 'Polygon',
    coordinates: [[[centro.lng - 0.05, centro.lat - 0.05], [centro.lng + 0.05, centro.lat - 0.05], [centro.lng + 0.05, centro.lat + 0.05], [centro.lng - 0.05, centro.lat + 0.05], [centro.lng - 0.05, centro.lat - 0.05]]],
  },
}

describe.skipIf(!online)('atendente: zona por bairro, raio e polígono', () => {
  it('escolha bairro (padrão): o bairro cadastrado vence o raio', async () => {
    const c = await cenario({ bairro: 'Moema', ponto: dentro, zonas: [zBairro, zRaio] })
    const [p] = await pedir(c)
    expect(p!.taxa_entrega_centavos).toBe(700)
    expect(p!.zona_nome).toBe('Moema')
  })

  it('escolha distância: o raio vence o bairro', async () => {
    const c = await cenario({ bairro: 'Moema', modo: 'distancia', ponto: dentro, zonas: [zBairro, zRaio] })
    const [p] = await pedir(c)
    expect(p!.taxa_entrega_centavos).toBe(1100)
    expect(p!.zona_nome).toBe('Raio 4 km')
  })

  it('escolha distância: fora de todo raio, o bairro ainda vale', async () => {
    const c = await cenario({ bairro: 'Moema', modo: 'distancia', ponto: longe, zonas: [zBairro, zRaio] })
    const [p] = await pedir(c)
    expect(p!.taxa_entrega_centavos).toBe(700)
  })

  it('loja só com bairro: igual nos dois modos', async () => {
    for (const modo of ['bairro', 'distancia'] as const) {
      const c = await cenario({ bairro: 'Moema', modo, zonas: [zBairro] })
      const [p] = await pedir(c)
      expect(p!.taxa_entrega_centavos, modo).toBe(700)
    }
  })

  it('só zona de raio, endereço com ponto gravado: casa o raio (antes ficava taxa 0)', async () => {
    const c = await cenario({ bairro: 'Sítio Novo', ponto: dentro, zonas: [zRaio] })
    const [p] = await pedir(c)
    expect(p!.taxa_entrega_centavos).toBe(1100)
    expect(p!.zona_nome).toBe('Raio 4 km')
  })

  it('só zona de polígono: casa o polígono', async () => {
    const c = await cenario({ bairro: 'Sítio Novo', ponto: dentro, zonas: [zPoligono] })
    const [p] = await pedir(c)
    expect(p!.taxa_entrega_centavos).toBe(1500)
  })

  it('endereço sem ponto: o geocodificador acha o ponto e o raio casa', async () => {
    const mapas = new FakeClienteMapas({ padrao: dentro })
    const c = await cenario({ bairro: 'Sítio Novo', zonas: [zRaio] })
    const [p] = await pedir(c, mapas)
    expect(p!.taxa_entrega_centavos).toBe(1100)
    // Tocar em "Último endereço" geocodifica uma vez; criar o pedido reaproveita o ponto.
    // Checagem de área e criação do pedido usam o mesmo ponto: uma consulta só (cida-l12-geocodifica-duas-vezes).
    expect(mapas.chamadas.filter((x) => x.operacao === 'geocodificar')).toHaveLength(1)
  })

  it('a primeira geocodificação grava lat/lng no endereço e o pedido seguinte não chama o geocodificador (cida-l12)', async () => {
    const mapas = new FakeClienteMapas({ padrao: dentro })
    const c = await cenario({ bairro: 'Sítio Novo', zonas: [zRaio] })
    const [p1] = await pedir(c, mapas)
    expect(p1!.taxa_entrega_centavos).toBe(1100)
    expect(mapas.chamadas.filter((x) => x.operacao === 'geocodificar')).toHaveLength(1)
    const { rows } = await poolSuper.query('select lat::float8 as lat, lng::float8 as lng, geocodificado_em from public.enderecos where id = $1', [c.enderecoId])
    expect(rows[0].lat).toBeCloseTo(dentro.lat, 5)
    expect(rows[0].lng).toBeCloseTo(dentro.lng, 5)
    expect(rows[0].geocodificado_em).not.toBeNull()
    // Outro processo (cache vazio) pede de novo: a área sai do ponto gravado, sem consulta ao provedor.
    limparGeocache()
    await poolSuper.query("update public.pedidos set status = 'entregue' where id = $1", [p1!.id])
    const outro = new FakeClienteMapas({ padrao: longe })
    const pedidos = await pedir(c, outro)
    expect(pedidos).toHaveLength(2)
    expect(pedidos.every((p) => p.taxa_entrega_centavos === 1100)).toBe(true)
    expect(outro.chamadas.filter((x) => x.operacao === 'geocodificar')).toHaveLength(0)
  }, 60000)

  it('endereço sem ponto e sem geocodificador: sem zona e taxa 0, o pedido não quebra', async () => {
    const c = await cenario({ bairro: 'Sítio Novo', zonas: [zRaio] })
    const [p] = await pedir(c, null)
    expect(p!.taxa_entrega_centavos).toBe(0)
    expect(p!.zona_nome).toBeNull()
  })

  it('escolha bairro com o bairro cadastrado: nem chama o geocodificador', async () => {
    const mapas = new FakeClienteMapas({ padrao: dentro })
    const c = await cenario({ bairro: 'Moema', zonas: [zBairro, zRaio] })
    const [p] = await pedir(c, mapas)
    expect(p!.taxa_entrega_centavos).toBe(700)
    expect(mapas.chamadas).toHaveLength(0)
  })
  /** Dialogo até o toque em "Último endereço". Devolve os textos que a loja mandou depois dele. */
  async function ateUltimoEndereco(c: Cenario, mapas: FakeClienteMapas | null): Promise<string> {
    for (const [tipo, txt] of [['texto', 'oi'], ['texto', '1'], ['texto', '1'], ['texto', '2'], ['texto', '0'], ['interativo', 'conf:ok']] as const) {
      await turno(c, tipo, txt, mapas)
    }
    const { rows: antes } = await poolSuper.query("select count(*)::int as n from public.mensagens where conversa_id = $1 and direcao = 'saida'", [c.conversaId])
    await turno(c, 'interativo', 'end:ultimo', mapas)
    const { rows } = await poolSuper.query(
      "select conteudo from public.mensagens where conversa_id = $1 and direcao = 'saida' order by criado_em offset $2",
      [c.conversaId, antes[0].n],
    )
    return rows.map((r: { conteudo: string }) => r.conteudo).join(' | ')
  }

  it('loja mista em distância: o último endereço fora de toda zona é barrado (ponto gravado)', async () => {
    const c = await cenario({ bairro: 'Sítio Novo', modo: 'distancia', ponto: longe, zonas: [zBairro, zRaio] })
    const msg = await ateUltimoEndereco(c, null)
    expect(msg).toContain('ainda não entregamos nesse endereço')
    expect(await lerPedidos(c.lojaId)).toHaveLength(0)
  }, 30000)

  it('loja mista em distância: sem ponto gravado, o geocodificador decide e barra', async () => {
    const mapas = new FakeClienteMapas({ padrao: longe })
    const c = await cenario({ bairro: 'Sítio Novo', modo: 'distancia', zonas: [zBairro, zRaio] })
    const msg = await ateUltimoEndereco(c, mapas)
    expect(msg).toContain('ainda não entregamos nesse endereço')
  }, 30000)

  it('loja mista em distância: endereço dentro do raio segue para o pagamento com a taxa do raio', async () => {
    const mapas = new FakeClienteMapas({ padrao: dentro })
    const c = await cenario({ bairro: 'Sítio Novo', modo: 'distancia', zonas: [zBairro, zRaio] })
    const msg = await ateUltimoEndereco(c, mapas)
    expect(msg).not.toContain('ainda não entregamos')
    await turno(c, 'interativo', 'pag:pix', mapas)
    const [p] = await lerPedidos(c.lojaId)
    expect(p!.taxa_entrega_centavos).toBe(1100)
    // Gate de área e criação do pedido dividem o mesmo ponto: 1 chamada só (cida-l12-geocodifica-duas-vezes).
    expect(mapas.chamadas.filter((x) => x.operacao === 'geocodificar')).toHaveLength(1)
  }, 30000)

  /** Dialogo até o endereço digitado (rua e cidade). Devolve os textos que a loja mandou após a cidade. */
  async function ateEnderecoDigitado(c: Cenario, mapas: FakeClienteMapas | null, rua = 'Rua Maracatins, 100'): Promise<string> {
    for (const [tipo, txt] of [['texto', 'oi'], ['texto', '1'], ['texto', '1'], ['texto', '2'], ['texto', '0'], ['interativo', 'conf:ok'], ['interativo', 'end:novo'], ['texto', rua]] as const) {
      await turno(c, tipo, txt, mapas)
    }
    const { rows: antes } = await poolSuper.query("select count(*)::int as n from public.mensagens where conversa_id = $1 and direcao = 'saida'", [c.conversaId])
    await turno(c, 'texto', 'São Paulo', mapas)
    const { rows } = await poolSuper.query(
      "select conteudo from public.mensagens where conversa_id = $1 and direcao = 'saida' order by criado_em offset $2",
      [c.conversaId, antes[0].n],
    )
    return rows.map((r: { conteudo: string }) => r.conteudo).join(' | ')
  }

  it('loja mista em distância: o endereço digitado fora de toda zona é barrado (cida-r15-001)', async () => {
    const mapas = new FakeClienteMapas({ padrao: longe })
    const c = await cenario({ bairro: 'Sítio Novo', modo: 'distancia', zonas: [zBairro, zRaio] })
    const msg = await ateEnderecoDigitado(c, mapas)
    expect(msg).toContain('ainda não entregamos nesse endereço')
    expect(msg).toContain('Informe o endereço de entrega')
    expect(msg).not.toContain('Como você prefere pagar')
    expect(await lerPedidos(c.lojaId)).toHaveLength(0)
  }, 30000)

  it('loja mista em distância: o endereço digitado dentro do raio segue e cobra a taxa do raio', async () => {
    const mapas = new FakeClienteMapas({ padrao: dentro })
    const c = await cenario({ bairro: 'Sítio Novo', modo: 'distancia', zonas: [zBairro, zRaio] })
    const msg = await ateEnderecoDigitado(c, mapas)
    expect(msg).toContain('Como você prefere pagar')
    await turno(c, 'interativo', 'pag:pix', mapas)
    const [p] = await lerPedidos(c.lojaId)
    expect(p!.taxa_entrega_centavos).toBe(1100)
  }, 30000)

  it('loja mista em distância: bairro de zona citado na rua vale quando nenhum raio cobre (cida-r16-001)', async () => {
    const mapas = new FakeClienteMapas({ padrao: longe })
    const zLimao = { nome: 'Limão', tipo: 'bairro', bairro: 'Limão', taxa: 600 }
    const c = await cenario({ bairro: 'Sítio Novo', modo: 'distancia', zonas: [zLimao, zRaio] })
    const msg = await ateEnderecoDigitado(c, mapas, 'Rua Doutor Zuquim 100, Limão')
    expect(msg).not.toContain('ainda não entregamos')
    expect(msg).toContain('Como você prefere pagar')
    await turno(c, 'interativo', 'pag:pix', mapas)
    const [p] = await lerPedidos(c.lojaId)
    expect(p!.taxa_entrega_centavos).toBe(600)
    // O bairro vai para a coluna própria e o logradouro fica só com a rua (tema 9).
    const ends = await lerEnderecos(c.clienteId)
    expect(ends.some((e) => e.bairro === 'Limão' && e.logradouro === 'Rua Doutor Zuquim 100')).toBe(true)
  }, 30000)

  it('loja mista em distância: sem ponto e sem bairro de zona, o endereço digitado é barrado (cida-r16-002)', async () => {
    const mapas = new FakeClienteMapas()
    const c = await cenario({ bairro: 'Sítio Novo', modo: 'distancia', zonas: [zBairro, zRaio] })
    const msg = await ateEnderecoDigitado(c, mapas)
    expect(msg).toContain('ainda não entregamos nesse endereço')
    expect(await lerPedidos(c.lojaId)).toHaveLength(0)
  }, 30000)
})
