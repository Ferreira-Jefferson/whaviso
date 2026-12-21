// Integracao do dreno para a corrida do motoboy (diego-r8v-36): o envio com motoboy_id sai para o
// telefone do motoboy (resolvido pela funcao definer), como template e sem conversa.
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { FakeClienteWhats } from '@whaviso/shared/clientes'
import { criarLogger } from '@whaviso/shared/logger'
import { drenarEnvios, type DepsDreno } from '../src/modules/enviar'
import { bancoAcessivel, cifra, fecharPools, lerEnvio, limpar, poolSuper, poolZap, semear } from './db'

const online = await bancoAcessivel()
if (!online) console.warn('[ZAP-enviar-motoboy] Postgres local inacessivel: integracao PULADA.')

const logger = criarLogger('teste-enviar-motoboy', 'silent')
const contas: string[] = []

const deps = (whats: DepsDreno['whats']): DepsDreno => ({ pool: poolZap, whats, cifra, logger, aleatorio: () => 0 })

async function ativarTemplateCorrida(ativo: boolean): Promise<void> {
  await poolSuper.query(
    "update public.templates set ativo = $1 where chave = 'corrida.motoboy' and loja_id is null",
    [ativo],
  )
}

// O claim do dreno e global: parte de `envios` vazio para a contagem ser deterministica.
beforeAll(async () => {
  if (online) await poolSuper.query('delete from public.envios')
})
afterEach(async () => {
  for (const id of contas) await limpar(id)
  contas.length = 0
  await ativarTemplateCorrida(false)
})
afterAll(async () => {
  await fecharPools()
})

describe.skipIf(!online)('ZAP-enviar: corrida do motoboy', () => {
  it('envio com motoboy_id sai para o telefone do motoboy, como template, sem conversa', async () => {
    const c = await semear()
    contas.push(c.contaId)
    await ativarTemplateCorrida(true)
    const cargo = (await poolSuper.query<{ id: string }>(
      "select id from public.cargos where chave = 'motoboy' and loja_id is null")).rows[0]!.id
    const pessoa = (await poolSuper.query<{ id: string }>(
      'insert into public.pessoas (loja_id, nome, cargo_id, telefone_cifrado) values ($1,$2,$3,$4) returning id',
      [c.lojaId, 'Diego', cargo, cifra.cifrar(Buffer.from('+5511977776666', 'utf8'))])).rows[0]!.id
    const motoboy = (await poolSuper.query<{ id: string }>(
      'insert into public.motoboys (loja_id, nome, pessoa_id) values ($1,$2,$3) returning id',
      [c.lojaId, 'Diego', pessoa])).rows[0]!.id
    // O gatilho enfileira sem variáveis: o zap monta o texto com os pedidos da corrida na hora de enviar.
    const end = (await poolSuper.query<{ id: string }>(
      `insert into public.enderecos (loja_id, cliente_id, logradouro, numero, bairro, referencia)
       values ($1,$2,'Rua das Flores','12','Centro','Portão azul') returning id`, [c.lojaId, c.clienteId])).rows[0]!.id
    const zona = (await poolSuper.query<{ id: string }>(
      `insert into public.zonas_entrega (loja_id, nome, bairro, taxa_cliente_centavos, valor_motoboy_centavos)
       values ($1,'Centro','Centro',500,800) returning id`, [c.lojaId])).rows[0]!.id
    const corrida = (await poolSuper.query<{ id: string }>(
      "insert into public.corridas (loja_id, motoboy_id, status) values ($1,$2,'despachada') returning id", [c.lojaId, motoboy])).rows[0]!.id
    const pedido = async (codigo: string, ordem: number, fiado: boolean) => (await poolSuper.query<{ id: string }>(
      `insert into public.pedidos (loja_id, cliente_id, numero_whatsapp_id, codigo, status, modalidade, subtotal_centavos,
                                   taxa_entrega_centavos, total_centavos, zona_id, endereco_id, motoboy_id, forma_pagamento,
                                   corrida_id, ordem_parada, fiado_em)
       values ($1,$2,$3,$4,'saiu_entrega','entrega',3000,500,3500,$5,$6,$7,'dinheiro',$8,$9,$10) returning id`,
      [c.lojaId, c.clienteId, c.numeroId, codigo, zona, end, motoboy, corrida, ordem, fiado ? new Date() : null])).rows[0]!.id
    const primeiro = await pedido('A1', 1, false)
    await pedido('A2', 2, true)
    const payload = { tipo: 'template', template: 'corrida.motoboy', variaveis: {} }
    const { rows } = await poolSuper.query<{ id: string }>(
      `insert into public.envios (loja_id, numero_whatsapp_id, motoboy_id, template_chave, payload, pedido_id, dedupe_chave)
       values ($1,$2,$3,'corrida.motoboy',$4::jsonb,$5,'teste-corrida') returning id`,
      [c.lojaId, c.numeroId, motoboy, JSON.stringify(payload), primeiro],
    )
    const whats = new FakeClienteWhats()

    const resumo = await drenarEnvios(deps(whats))

    expect(resumo).toMatchObject({ reivindicados: 1, enviados: 1, falhas: 0 })
    expect((await lerEnvio(rows[0]!.id)).status).toBe('enviado')
    expect(whats.chamadas[0]!.entrada).toMatchObject({ para: '+5511977776666' })
    const texto = JSON.stringify(whats.chamadas[0]!.entrada)
    expect(texto).toContain('A1, A2')
    expect(texto).toContain('A1: Dinheiro, sem troco, cobrar R$ 35,00')
    expect(texto).toContain('A2: Fiado (paga depois), não cobrar na porta')
    expect(texto).toContain('R$ 16,00')
  })
})
