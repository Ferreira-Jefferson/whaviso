// O atendente do WhatsApp faz encomenda do jeito que a loja configurou (patricia-l8-atendente-encomenda):
// pede a data e o horário, recusa antes da antecedência mínima e oferece a primeira data possível,
// grava `agendado_para` no pedido e, se a loja pede sinal, cobra só o sinal por Pix. Também pede o CEP
// ou a cidade em loja só com zona por raio ou polígono (cida-l8-atendente-cidade).
// Motor real sob o role whaviso_atendente, com o relógio e o geocodificador falsos. Sem LLM, sem Meta.
import { afterAll, afterEach, describe, expect, it } from 'vitest'
import { FakeClienteMapas } from '@whaviso/shared/clientes'
import { criarLogger } from '@whaviso/shared/logger'
import { criarPixDecifra, criarRegistry, processarProximaMensagem, type DepsMotor } from '../src/modules/motor_fluxo'
import {
  bancoAcessivel, fecharPools, inserirEntrada, lerEnvios, lerPedidos, limpar, MASTER_KEY, poolAtendente, poolSuper, semear,
  type Cenario, type OpcoesCenario,
} from './db'

const online = await bancoAcessivel()
const logger = criarLogger('atendente-teste', 'silent')
const registry = criarRegistry()
const pixDecifra = criarPixDecifra(MASTER_KEY)

const cenarios: string[] = []
afterEach(async () => {
  while (cenarios.length) await limpar(cenarios.pop()!)
})
afterAll(fecharPools)

const AGORA = new Date('2026-12-16T15:00:00Z') // 12:00 em São Paulo

async function turno(c: Cenario, tipo: 'texto' | 'interativo', conteudo: string, mapas: FakeClienteMapas | null = null) {
  await inserirEntrada(c, tipo, conteudo)
  const deps: DepsMotor = { pool: poolAtendente, logger, registry, conversaId: c.conversaId, pixDecifra, mapas, agora: () => AGORA }
  expect(await processarProximaMensagem(deps)).toBe('processada')
}

async function textos(c: Cenario): Promise<string[]> {
  const envios = await lerEnvios(c.conversaId)
  return envios.map((e) => {
    const p = e.payload as { texto?: string; corpo?: string }
    return p.texto ?? p.corpo ?? JSON.stringify(p)
  })
}

async function ultimaResposta(c: Cenario): Promise<string> {
  const t = await textos(c)
  return t[t.length - 1]!
}

/** Monta o carrinho (Burger pequeno, R$ 20,00) e confirma. */
async function ateConfirmar(c: Cenario, mapas: FakeClienteMapas | null = null) {
  await turno(c, 'texto', 'oi', mapas)
  await turno(c, 'texto', '1', mapas)
  await turno(c, 'texto', '1', mapas)
  await turno(c, 'texto', '1', mapas) // tamanho pequeno
  await turno(c, 'texto', '0', mapas)
  await turno(c, 'interativo', 'conf:ok', mapas)
}

async function cenario(config: { antecedencia?: number | null; sinal?: number | null } | null, op: OpcoesCenario = {}) {
  const c = await semear(op)
  cenarios.push(c.contaId)
  if (config) {
    await poolSuper.query(
      `insert into public.agendamento_config (loja_id, modo, antecedencia_min_horas, sinal_percentual)
       values ($1, 'desligado', $2, $3)
       on conflict (loja_id) do update set antecedencia_min_horas = $2, sinal_percentual = $3`,
      [c.lojaId, config.antecedencia ?? null, config.sinal ?? null],
    )
  }
  return c
}

/** Valor (centavos) da tag 54 do BR Code do Pix. */
function valorDoBrCode(br: string): number | null {
  let i = 0
  while (i + 4 <= br.length) {
    const tag = br.slice(i, i + 2)
    const len = Number(br.slice(i + 2, i + 4))
    const val = br.slice(i + 4, i + 4 + len)
    if (tag === '54') return Math.round(Number(val) * 100)
    i += 4 + len
  }
  return null
}

describe.skipIf(!online)('atendente: encomenda com data e sinal', () => {
  it('loja sem encomenda configurada: nada muda, o pedido nasce para agora', async () => {
    const c = await cenario(null)
    await ateConfirmar(c)
    expect(await ultimaResposta(c)).toContain('último endereço')
    await turno(c, 'interativo', 'end:ultimo')
    await turno(c, 'interativo', 'pag:dinheiro')
    const [p] = await lerPedidos(c.lojaId)
    const { rows } = await poolSuper.query('select agendado_para from public.pedidos where id = $1', [p!.id])
    expect(rows[0].agendado_para).toBeNull()
  })

  it('loja com antecedência de 48 h: pergunta se é para agora ou encomenda', async () => {
    const c = await cenario({ antecedencia: 48, sinal: 50 })
    await ateConfirmar(c)
    const r = await ultimaResposta(c)
    expect(r).toContain('encomenda')
    expect(r).toContain('2 dias de antecedência')
  })

  it('recusa data antes da antecedência e oferece a primeira data possível', async () => {
    const c = await cenario({ antecedencia: 48, sinal: 50 })
    await ateConfirmar(c)
    await turno(c, 'interativo', 'enc:data')
    await turno(c, 'texto', 'amanhã às 10h') // 22 h depois
    const r = await ultimaResposta(c)
    expect(r).toContain('2 dias de antecedência')
    expect(r).toContain('A primeira data possível é 18/12 às 12h')
    expect(await lerPedidos(c.lojaId)).toHaveLength(0)
  })

  it('recusa data no passado, data sem horário e data inventada', async () => {
    const c = await cenario({ antecedencia: 48, sinal: null })
    await ateConfirmar(c)
    await turno(c, 'interativo', 'enc:data')
    await turno(c, 'texto', 'hoje às 8h')
    expect(await ultimaResposta(c)).toContain('já passaram')
    await turno(c, 'texto', '20/12')
    expect(await ultimaResposta(c)).toContain('Faltou o horário')
  })

  it('data inventada é recusada e o cliente pode tentar de novo com uma data boa', async () => {
    const c = await cenario({ antecedencia: 48, sinal: null })
    await ateConfirmar(c)
    await turno(c, 'interativo', 'enc:data')
    await turno(c, 'texto', '31/02 às 10h')
    expect(await ultimaResposta(c)).toContain('não existe')
    await turno(c, 'texto', '22/12 às 10h')
    expect(await ultimaResposta(c)).toContain('último endereço')
  })

  it('encomenda com 48 h e sinal de 50%: o pedido leva a data e o Pix cobra só o sinal', async () => {
    const c = await cenario({ antecedencia: 48, sinal: 50 })
    await ateConfirmar(c)
    await turno(c, 'interativo', 'enc:data')
    await turno(c, 'texto', '20/12 às 15h')
    expect(await textos(c)).toContain('Combinado: encomenda para 20/12 às 15h.')
    await turno(c, 'interativo', 'end:ultimo')
    expect(await ultimaResposta(c)).toContain('sinal de 50%')
    await turno(c, 'interativo', 'pag:pix')

    const [p] = await lerPedidos(c.lojaId)
    expect(p!.total_centavos).toBe(2000)
    const { rows } = await poolSuper.query('select agendado_para, sinal_centavos from public.pedidos where id = $1', [p!.id])
    expect(new Date(rows[0].agendado_para).toISOString()).toBe('2026-12-20T18:00:00.000Z')
    expect(rows[0].sinal_centavos).toBe(0) // o sinal só entra no caixa quando o pagamento é conciliado

    const t = await textos(c)
    expect(t.some((x) => x.includes('Encomenda') && x.includes('recebida para 20/12 às 15h'))).toBe(true)
    expect(t.some((x) => x.includes('sinal de R$ 10,00') && x.includes('Falta R$ 10,00'))).toBe(true)
    const br = t.find((x) => x.startsWith('000201'))!
    expect(valorDoBrCode(br)).toBe(1000)
  })

  it('encomenda sem sinal na loja: o Pix cobra o total', async () => {
    const c = await cenario({ antecedencia: 24, sinal: null })
    await ateConfirmar(c)
    await turno(c, 'interativo', 'enc:data')
    await turno(c, 'texto', '18/12 12:30')
    await turno(c, 'interativo', 'end:ultimo')
    await turno(c, 'interativo', 'pag:pix')
    const br = (await textos(c)).find((x) => x.startsWith('000201'))!
    expect(valorDoBrCode(br)).toBe(2000)
  })

  it('"Para agora" cria o pedido sem data e o Pix cobra o total, mesmo com sinal na loja', async () => {
    const c = await cenario({ antecedencia: 48, sinal: 50 })
    await ateConfirmar(c)
    await turno(c, 'interativo', 'enc:agora')
    await turno(c, 'interativo', 'end:ultimo')
    await turno(c, 'interativo', 'pag:pix')
    const [p] = await lerPedidos(c.lojaId)
    const { rows } = await poolSuper.query('select agendado_para from public.pedidos where id = $1', [p!.id])
    expect(rows[0].agendado_para).toBeNull()
    const br = (await textos(c)).find((x) => x.startsWith('000201'))!
    expect(valorDoBrCode(br)).toBe(2000)
  })

  it('sem chave Pix ativa: não oferece Pix e a encomenda segue com a data', async () => {
    const c = await cenario({ antecedencia: 48, sinal: 50 }, { semPix: true })
    await ateConfirmar(c)
    await turno(c, 'interativo', 'enc:data')
    await turno(c, 'texto', '20/12 às 15h')
    await turno(c, 'interativo', 'end:ultimo')
    const r = await ultimaResposta(c)
    expect(r).not.toContain('Pix')
    expect(r).not.toContain('sinal')
    await turno(c, 'interativo', 'pag:dinheiro')
    const [p] = await lerPedidos(c.lojaId)
    const { rows } = await poolSuper.query('select agendado_para from public.pedidos where id = $1', [p!.id])
    expect(rows[0].agendado_para).not.toBeNull()
  })
})

const KM = 0.009
const centro = { lat: -23.55, lng: -46.63 }
const raio = { nome: 'Raio 4 km', tipo: 'raio', area: { centro, metros: 4000 }, taxa: 1100 }

describe.skipIf(!online)('atendente: CEP ou cidade em loja só com raio', () => {
  async function lojaComRaio() {
    const c = await semear()
    cenarios.push(c.contaId)
    await poolSuper.query(`update public.enderecos set ativo = false where id = $1`, [c.enderecoId])
    await poolSuper.query(
      `insert into public.zonas_entrega (loja_id, nome, tipo, area, taxa_cliente_centavos) values ($1,$2,'raio'::tipo_zona,$3::jsonb,$4)`,
      [c.lojaId, raio.nome, JSON.stringify(raio.area), raio.taxa],
    )
    await poolSuper.query(`update public.lojas set endereco = '{"cidade":"Osasco","uf":"SP"}'::jsonb where id = $1`, [c.lojaId])
    return c
  }

  it('pede o CEP depois da rua e grava o CEP no endereço', async () => {
    const c = await lojaComRaio()
    await ateConfirmar(c)
    await turno(c, 'texto', 'Rua das Flores, 100')
    expect(await ultimaResposta(c)).toContain('CEP')
    await turno(c, 'texto', '04567-000')
    const { rows } = await poolSuper.query('select logradouro, cep, cidade from public.enderecos where cliente_id = $1 order by criado_em desc limit 1', [c.clienteId])
    expect(rows[0]).toMatchObject({ logradouro: 'Rua das Flores, 100', cep: '04567000', cidade: null })
    expect(await ultimaResposta(c)).toContain('Como você prefere pagar')
  })

  it('sem CEP, aceita a cidade e o geocodificador recebe a cidade do cliente, não a da loja', async () => {
    const c = await lojaComRaio()
    const mapas = new FakeClienteMapas({ padrao: { lat: centro.lat + KM, lng: centro.lng } })
    await ateConfirmar(c, mapas)
    await turno(c, 'texto', 'Rua das Flores, 100', mapas)
    await turno(c, 'texto', 'Taboão da Serra', mapas)
    await turno(c, 'interativo', 'pag:dinheiro', mapas)
    const consultas = mapas.chamadas.filter((x) => x.operacao === 'geocodificar').map((x) => String(x.entrada))
    expect(consultas).toHaveLength(1)
    expect(consultas[0]).toContain('Taboão da Serra')
    expect(consultas[0]).not.toContain('Osasco')
    const [p] = await lerPedidos(c.lojaId)
    expect(p!.taxa_entrega_centavos).toBe(1100)
  })

  it('resposta que não é CEP nem cidade pede de novo', async () => {
    const c = await lojaComRaio()
    await ateConfirmar(c)
    await turno(c, 'texto', 'Rua das Flores, 100')
    await turno(c, 'texto', '123')
    expect(await ultimaResposta(c)).toContain('Não entendi')
  })

  it('loja com zona de bairro continua perguntando o bairro, sem pedir CEP', async () => {
    const c = await semear({ taxaZonaCentavos: 700 })
    cenarios.push(c.contaId)
    await ateConfirmar(c)
    await turno(c, 'interativo', 'end:novo')
    expect(await ultimaResposta(c)).toContain('Para qual bairro')
  })
})
