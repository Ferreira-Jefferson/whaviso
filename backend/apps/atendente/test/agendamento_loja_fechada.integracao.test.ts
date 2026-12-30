// Pedido com a loja fechada e agendamento aceito: o atendente exige dia e hora dentro do horário antes
// de criar o pedido. Vale a situação da loja no momento da confirmação. Motor real, relógio falso.
import { afterAll, afterEach, describe, expect, it } from 'vitest'
import { criarLogger } from '@whaviso/shared/logger'
import { criarPixDecifra, criarRegistry, processarProximaMensagem, type DepsMotor } from '../src/modules/motor_fluxo'
import {
  bancoAcessivel, fecharPools, inserirEntrada, lerEnvios, lerPedidos, limpar, MASTER_KEY, poolAtendente, poolSuper,
  semear, setContexto, type Cenario,
} from './db'

const online = await bancoAcessivel()
const logger = criarLogger('atendente-teste', 'silent')
const registry = criarRegistry()
const pixDecifra = criarPixDecifra(MASTER_KEY)

// Quarta-feira, 16/12/2026, horário de São Paulo. A loja atende todo dia das 18h às 23h.
const MEIO_DIA = new Date('2026-12-16T15:00:00Z')
const NOITE = new Date('2026-12-16T22:00:00Z')
const TARDE_DA_NOITE = new Date('2026-12-17T02:30:00Z')

const cenarios: string[] = []
afterEach(async () => {
  while (cenarios.length) await limpar(cenarios.pop()!)
})
afterAll(fecharPools)

async function cenario(agendamento: boolean): Promise<Cenario> {
  const c = await semear({ semDisponibilidade: true })
  cenarios.push(c.contaId)
  for (let dia = 0; dia < 7; dia++) {
    await poolSuper.query(
      `insert into public.horarios_funcionamento (loja_id, dia_semana, abre, fecha) values ($1,$2,'18:00','23:00')`,
      [c.lojaId, dia],
    )
  }
  if (agendamento) {
    await poolSuper.query(`insert into public.agendamento_config (loja_id, modo) values ($1, '24h')`, [c.lojaId])
  }
  return c
}

async function turno(c: Cenario, agora: Date, tipo: 'texto' | 'interativo', conteudo: string): Promise<string> {
  await inserirEntrada(c, tipo, conteudo)
  const deps: DepsMotor = { pool: poolAtendente, logger, registry, pixDecifra, mapas: null, conversaId: c.conversaId, agora: () => agora }
  expect(await processarProximaMensagem(deps)).toBe('processada')
  const p = (await lerEnvios(c.conversaId)).at(-1)!.payload as { texto?: string }
  return p.texto ?? ''
}

function carrinhoNa(c: Cenario, etapa: 'confirmar' | 'pagamento') {
  return setContexto(c.conversaId, {
    etapa,
    carrinho: [{ item_id: c.cardapio.burger, quantidade: 1, opcoes_ids: [c.cardapio.pequena] }],
    ...(etapa === 'pagamento' ? { endereco_id: c.enderecoId } : {}),
  })
}

const agendado = async (c: Cenario) =>
  (await poolSuper.query<{ agendado_para: Date | null }>('select agendado_para from public.pedidos where loja_id = $1', [c.lojaId])).rows

describe.skipIf(!online)('atendente: agendamento com a loja fechada', () => {
  it('confirmar pede dia e hora, recusa fora do horário e cria o pedido com a data', async () => {
    const c = await cenario(true)
    await carrinhoNa(c, 'confirmar')
    expect(await turno(c, MEIO_DIA, 'interativo', 'conf:ok')).toContain('Para qual dia e horário?')
    expect(await turno(c, MEIO_DIA, 'texto', '18/12 às 10h')).toContain('não atende nesse dia e horário')
    await turno(c, MEIO_DIA, 'texto', '18/12 às 19h')
    await turno(c, MEIO_DIA, 'interativo', 'end:ultimo')
    await turno(c, MEIO_DIA, 'interativo', 'pag:cartao')
    expect((await agendado(c))[0]!.agendado_para?.toISOString()).toBe('2026-12-18T22:00:00.000Z')
  })

  it('conversa que começou aberta e fecha antes do pagamento: pede a data antes de criar', async () => {
    const c = await cenario(true)
    await carrinhoNa(c, 'pagamento')
    expect(await turno(c, TARDE_DA_NOITE, 'interativo', 'pag:cartao')).toContain('Para qual dia e horário?')
    expect(await lerPedidos(c.lojaId)).toHaveLength(0)
  })

  it('loja fechada sem agendamento no momento da confirmação: avisa e não cria o pedido', async () => {
    const c = await cenario(false)
    await carrinhoNa(c, 'pagamento')
    expect(await turno(c, TARDE_DA_NOITE, 'interativo', 'pag:cartao')).toContain('está fechada')
    await carrinhoNa(c, 'confirmar')
    expect(await turno(c, TARDE_DA_NOITE, 'interativo', 'conf:ok')).toContain('está fechada')
    expect(await lerPedidos(c.lojaId)).toHaveLength(0)
  })

  it('loja aberta: segue para agora, sem pedir data', async () => {
    const c = await cenario(true)
    await carrinhoNa(c, 'pagamento')
    await turno(c, NOITE, 'interativo', 'pag:cartao')
    expect((await agendado(c))[0]!.agendado_para).toBeNull()
  })
})
