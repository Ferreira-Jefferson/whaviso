// Integracao do painel do console: "Lojas ativas" conta lojas em trial e o /saude lista lojas
// paradas (sem pedido ha 7 dias), contas inadimplentes e falhas de envio. Por DELTA/id, pois o
// banco de teste e compartilhado.
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { randomUUID } from 'node:crypto'
import { criarLogger } from '@whaviso/shared/logger'
import {
  bancoAcessivel, criarConta, criarLoja, criarMembro, criarOperador, criarUsuario, fecharPools, limpar,
  novoCenario, poolApi, poolSuper, type Cenario,
} from '../../../test/db'
import { verificadorFake } from '../../../test/app'
import { construirApp } from '../../app'
import { envSchema } from '../../env'
import { criarPlataformaPainelRoutes } from './routes'

const online = await bancoAcessivel()
const d = online ? describe : describe.skip

type App = Awaited<ReturnType<typeof construirApp>>

d('plataforma_painel: saude das lojas', () => {
  const cenario: Cenario = novoCenario()
  let app: App
  let dono: string
  let operador: string
  let conta: string
  let lojaParada: string
  let lojaViva: string
  let lojaNova: string
  let lojaFalha: string

  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- corpo JSON livre nos testes
  async function get(user: string, url: string): Promise<{ status: number; corpo: any }> {
    const res = await app.inject({
      method: 'GET', url: `/v1/plataforma-painel${url}`, headers: { authorization: `Bearer ${user}` },
    })
    return { status: res.statusCode, corpo: res.json() }
  }

  async function pedido(lojaId: string, diasAtras: number): Promise<void> {
    await poolSuper.query(
      `insert into public.pedidos (loja_id, codigo, status, subtotal_centavos, total_centavos, criado_em)
       values ($1, $2, 'novo', 1000, 1000, now() - make_interval(days => $3::int))`,
      [lojaId, randomUUID().slice(0, 6), diasAtras])
  }

  beforeAll(async () => {
    const env = envSchema.parse({
      DATABASE_URL: 'postgres://ignorado', SUPABASE_URL: 'https://exemplo.supabase.co',
      APP_URL: 'http://localhost:5173', RATE_LIMIT_MAX: '100000',
    })
    dono = await criarUsuario(cenario)
    operador = await criarUsuario(cenario)
    conta = await criarConta(cenario, dono)
    await criarMembro(conta, dono, 'dono', null)
    await criarOperador(operador, 'operador')
    lojaParada = await criarLoja(conta)
    lojaViva = await criarLoja(conta)
    lojaNova = await criarLoja(conta)
    lojaFalha = await criarLoja(conta)
    // Cadastro antigo para as lojas que podem parar; a lojaNova fica com o cadastro de agora.
    await poolSuper.query(
      "update public.lojas set criado_em = now() - interval '30 days' where id = any($1)",
      [[lojaParada, lojaViva, lojaFalha]])
    await pedido(lojaParada, 10)
    await pedido(lojaViva, 1)
    await pedido(lojaFalha, 1)
    // Conta em trial: as 4 lojas contam como ativas.
    const a = await poolSuper.query<{ id: string }>(
      `insert into public.assinaturas (conta_id, status, valor_mensal_centavos, trial_ate)
       values ($1, 'trial', 8990, now() + interval '5 days') returning id`, [conta])
    await poolSuper.query(
      `insert into public.faturas (assinatura_id, conta_id, competencia, valor_centavos, vencimento, status)
       values ($1, $2, '2000-01-01', 8990, '2000-01-10', 'atrasada')`, [a.rows[0]!.id, conta])
    const num = await poolSuper.query<{ id: string }>(
      `insert into public.numeros_whatsapp (loja_id, phone_number_id, waba_id, status)
       values ($1, $2, 'waba', 'conectado') returning id`, [lojaFalha, `pn-${randomUUID()}`])
    await poolSuper.query(
      `insert into public.envios (loja_id, numero_whatsapp_id, payload, status, erro)
       values ($1, $2, '{}'::jsonb, 'falhou', 'x'), ($1, $2, '{}'::jsonb, 'falhou', 'y')`,
      [lojaFalha, num.rows[0]!.id])
    app = await construirApp({
      env, pool: poolApi, logger: criarLogger('plataforma-painel-saude', 'silent'),
      verificador: verificadorFake,
      modulos: [{ prefixo: 'plataforma-painel', plugin: criarPlataformaPainelRoutes({ ttlMs: 0 }) }],
    })
    await app.ready()
  })

  afterAll(async () => {
    if (app) await app.close()
    await poolSuper.query('delete from public.faturas where conta_id = $1', [conta])
    await poolSuper.query('delete from public.assinaturas where conta_id = $1', [conta])
    await limpar(cenario)
    await fecharPools()
  })

  it('membro de loja recebe 403 em /saude', async () => {
    expect((await get(dono, '/saude')).status).toBe(403)
  })

  it('loja sem assinatura conta como ativa, igual a tela Usuarios (helena-r8v-41)', async () => {
    const semAssinatura = await criarConta(cenario, dono)
    const lojaSem = await criarLoja(semAssinatura)
    const antes = (await get(operador, '/resumo')).corpo.lojas_ativas
    const outra = await criarLoja(semAssinatura)
    await poolSuper.query('update public.lojas set suspensa = true where id = $1', [outra])
    const depois = (await get(operador, '/resumo')).corpo.lojas_ativas
    expect(lojaSem).toBeTruthy()
    expect(depois).toBe(antes) // suspensa nao conta
    const conta2 = await poolSuper.query<{ n: number }>(
      'select count(*)::int as n from public.lojas where ativo and not suspensa')
    expect(depois).toBe(conta2.rows[0]!.n)
  })

  it('resumo traz pedidos de hoje e dos ultimos 7 dias, sem rascunho', async () => {
    const antes = (await get(operador, '/resumo')).corpo.pedidos
    await pedido(lojaViva, 0)
    await pedido(lojaViva, 3)
    await pedido(lojaViva, 9) // fora da janela
    await poolSuper.query(
      `insert into public.pedidos (loja_id, codigo, status, subtotal_centavos, total_centavos)
       values ($1, $2, 'rascunho', 1000, 1000)`, [lojaViva, randomUUID().slice(0, 6)])
    const depois = (await get(operador, '/resumo')).corpo.pedidos
    expect(depois.hoje - antes.hoje).toBe(1)
    expect(depois.ultimos_7_dias - antes.ultimos_7_dias).toBe(2)
  })

  it('lista lojas com cadastro incompleto e o que falta', async () => {
    await poolSuper.query(
      `insert into public.horarios_funcionamento (loja_id, dia_semana, abre, fecha, ativo)
       values ($1, 1, '10:00', '22:00', true)`, [lojaViva])
    const r = await get(operador, '/saude')
    expect(r.status, JSON.stringify(r.corpo)).toBe(200)
    const item = r.corpo.cadastro_incompleto.find((l: { loja_id: string }) => l.loja_id === lojaViva)
    expect(item.faltando).toEqual(['cardapio', 'zona', 'numero'])
    expect(item.conta_id).toBe(conta) // a linha abre a conta (helena-r10-p3-cadastro-incompleto)
    const falha = r.corpo.cadastro_incompleto.find((l: { loja_id: string }) => l.loja_id === lojaFalha)
    expect(falha.faltando).toEqual(expect.arrayContaining(['horario', 'cardapio', 'zona']))
    expect(falha.faltando).not.toContain('numero') // lojaFalha tem numero conectado
  })

  it('lojas em trial contam como ativas', async () => {
    const r = await get(operador, '/resumo')
    expect(r.status).toBe(200)
    expect(r.corpo.lojas_ativas).toBeGreaterThanOrEqual(4)
  })

  it('lista loja parada, conta inadimplente e falhas de envio', async () => {
    const r = await get(operador, '/saude')
    expect(r.status, JSON.stringify(r.corpo)).toBe(200)
    expect(r.corpo.dias_parada).toBe(7)
    const paradas = r.corpo.lojas_paradas.map((l: { loja_id: string }) => l.loja_id)
    expect(paradas).toContain(lojaParada)
    expect(paradas).not.toContain(lojaViva) // pedido ontem
    expect(paradas).not.toContain(lojaNova) // cadastro de agora: ainda nao teve tempo de parar
    const inad = r.corpo.inadimplentes.find((c: { conta_id: string }) => c.conta_id === conta)
    expect(inad).toMatchObject({ valor_centavos: 8990, faturas: 1, vencida_desde: '2000-01-10' })
    const falha = r.corpo.falhas_envio.find((l: { loja_id: string }) => l.loja_id === lojaFalha)
    expect(falha.falhas_envio_7d).toBe(2)
    expect(r.corpo.falhas_envio.map((l: { loja_id: string }) => l.loja_id)).not.toContain(lojaViva)
  })

  it('lista número pausado e trial perto de vencer (helena-r10-p3-painel-numero-trial)', async () => {
    await poolSuper.query(
      `insert into public.numeros_whatsapp (loja_id, phone_number_id, waba_id, status)
       values ($1, $2, 'waba', 'pausado')`, [lojaViva, `pn-${randomUUID()}`])
    const r = await get(operador, '/saude')
    expect(r.status, JSON.stringify(r.corpo)).toBe(200)
    const num = r.corpo.numeros_com_problema.find((n: { loja_id: string }) => n.loja_id === lojaViva)
    expect(num).toMatchObject({ conta_id: conta, status: 'pausado' })
    // helena-r11-002: a mesma loja não conta também como cadastro incompleto por falta de número.
    const incompleto = r.corpo.cadastro_incompleto.find((l: { loja_id: string }) => l.loja_id === lojaViva)
    expect(incompleto.faltando).toEqual(['cardapio', 'zona'])
    expect(r.corpo.numeros_com_problema.map((n: { loja_id: string }) => n.loja_id)).not.toContain(lojaFalha) // conectado
    expect(r.corpo.dias_trial_vencendo).toBe(7)
    const trial = r.corpo.trials_vencendo.find((t: { conta_id: string }) => t.conta_id === conta)
    expect(trial.conta_nome).toBeTruthy()

    // Trial a 30 dias do fim fica de fora do alerta.
    await poolSuper.query("update public.assinaturas set trial_ate = now() + interval '30 days' where conta_id = $1", [conta])
    const longe = await get(operador, '/saude')
    expect(longe.corpo.trials_vencendo.map((t: { conta_id: string }) => t.conta_id)).not.toContain(conta)
  })

  it('alertas trazem a contagem real, s� o que � maior que zero, na ordem do console', async () => {
    const r = await get(operador, '/saude')
    expect(r.status, JSON.stringify(r.corpo)).toBe(200)
    const alertas = r.corpo.alertas as { chave: string; titulo: string; quantidade: number }[]
    expect(alertas.length).toBeGreaterThan(0)
    for (const a of alertas) {
      expect(a.quantidade).toBeGreaterThan(0)
      expect(a.titulo).toBeTruthy()
    }
    const por = new Map(alertas.map((a) => [a.chave, a.quantidade]))
    expect(por.get('lojas_paradas')).toBeGreaterThanOrEqual(r.corpo.lojas_paradas.length)
    expect(por.get('inadimplentes')).toBeGreaterThanOrEqual(1)
    expect(por.get('falhas_envio')).toBeGreaterThanOrEqual(1)
    const ordem = ['numeros_com_problema', 'inadimplentes', 'falhas_envio', 'lojas_paradas', 'trials_vencendo', 'cadastro_incompleto']
    const vistas = alertas.map((a) => ordem.indexOf(a.chave))
    expect(vistas).toEqual([...vistas].sort((a, b) => a - b))
    expect(vistas).not.toContain(-1)
  })
})
