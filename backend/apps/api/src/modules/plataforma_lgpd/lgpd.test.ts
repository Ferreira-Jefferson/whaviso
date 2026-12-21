// Integracao: a operadora anonimiza o cliente final a pedido do titular (helena-r8v-44).
// Banco real, role whaviso_api. Confere: dados pessoais somem, pedidos ficam, evento sem PII,
// outra loja intacta, 404 sem cliente, 403 sem permissao.
import { randomUUID } from 'node:crypto'
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { criarCifra } from '@whaviso/shared/cifra'
import {
  bancoAcessivel, criarConta, criarLoja, criarOperador, criarUsuario,
  fecharPools, limpar, novoCenario, poolApi, poolSuper, type Cenario,
} from '../../../test/db'
import { verificadorFake } from '../../../test/app'
import { construirApp } from '../../app'
import { envSchema } from '../../env'
import { criarPlataformaLgpdRoutes } from './routes'

const online = await bancoAcessivel()
const d = online ? describe : describe.skip

const cifra = criarCifra('master-key-de-teste-lgpd-0123456789012345')
const TELEFONE = '+5511987654321'

d('plataforma_lgpd: anonimizar cliente (integracao)', () => {
  let app: Awaited<ReturnType<typeof construirApp>>
  const c: Cenario = novoCenario()
  let admin: string
  let operador: string
  let suporte: string
  let lojaA: string
  let lojaB: string
  let clienteA: string
  let clienteB: string

  async function criarCliente(lojaId: string): Promise<string> {
    const { rows } = await poolSuper.query<{ id: string }>(
      `insert into public.clientes (loja_id, telefone_hash, telefone_cifrado, nome, documento_cifrado, documento_resumo)
       values ($1, $2, $3, 'Maria da Silva', $4, 'CPF final 4725') returning id`,
      [lojaId, cifra.hashTelefone(TELEFONE), cifra.cifrar(Buffer.from(TELEFONE)), cifra.cifrar(Buffer.from('12345678909'))],
    )
    const id = rows[0]!.id
    await poolSuper.query(
      `insert into public.enderecos (loja_id, cliente_id, apelido, logradouro, numero, bairro, cidade, uf, cep)
       values ($1, $2, 'Casa', 'Rua das Flores', '10', 'Centro', 'São Paulo', 'SP', '01000000')`,
      [lojaId, id],
    )
    await poolSuper.query(
      `insert into public.pedidos (loja_id, cliente_id, codigo, status, subtotal_centavos, total_centavos)
       values ($1, $2, $3, 'entregue', 5000, 5000)`,
      [lojaId, id, `LGPD-${randomUUID().slice(0, 6)}`],
    )
    const numId = randomUUID()
    await poolSuper.query(
      `insert into public.numeros_whatsapp (id, loja_id, phone_number_id, waba_id, status)
       values ($1, $2, $3, $4, 'conectado'::status_numero)`,
      [numId, lojaId, `pn_${numId}`, `waba_${numId}`],
    )
    const { rows: [conv] } = await poolSuper.query<{ id: string }>(
      `insert into public.conversas (loja_id, numero_whatsapp_id, cliente_id, contexto)
       values ($1, $3, $2, '{"nome":"Maria"}'::jsonb) returning id`,
      [lojaId, id, numId],
    )
    await poolSuper.query(
      `insert into public.mensagens (loja_id, conversa_id, direcao, autor, conteudo, transcricao)
       values ($1, $2, 'entrada', 'cliente', 'Meu nome é Maria, moro na Rua das Flores 10', 'áudio: Rua das Flores'),
              ($1, $2, 'saida', 'ia', 'Olá! Qual o seu pedido?', null)`,
      [lojaId, conv!.id],
    )
    await poolSuper.query(
      `insert into public.envios (loja_id, numero_whatsapp_id, cliente_id, payload, status)
       values ($1, $3, $2, '{"tipo":"texto","texto":"Maria, vamos entregar na Rua das Flores 10"}'::jsonb, 'enviado'),
              ($1, $3, $2, '{"tipo":"template","template":"pedido_status","variaveis":{"nome":"Maria"}}'::jsonb, 'agendado')`,
      [lojaId, id, numId],
    )
    await poolSuper.query(
      "update public.pedidos set observacao = 'Entregar para Maria no portão azul' where cliente_id = $1",
      [id],
    )
    return id
  }

  beforeAll(async () => {
    const env = envSchema.parse({
      DATABASE_URL: 'postgres://ignorado',
      SUPABASE_URL: 'https://exemplo.supabase.co',
      APP_URL: 'http://localhost:5173',
      RATE_LIMIT_MAX: '100000',
    })
    app = await construirApp({
      env, pool: poolApi, logger: false, verificador: verificadorFake,
      modulos: [{ prefixo: 'plataforma-lgpd', plugin: criarPlataformaLgpdRoutes(cifra) }],
    })
    await app.ready()
    admin = await criarUsuario(c)
    await criarOperador(admin, 'operador')
    operador = admin
    suporte = await criarUsuario(c)
    await poolSuper.query(
      "insert into public.operadores (id, user_id, nome, papel) values (gen_random_uuid(), $1, 'Sup', 'suporte')",
      [suporte],
    )
    const dono = await criarUsuario(c)
    const conta = await criarConta(c, dono)
    lojaA = await criarLoja(conta)
    lojaB = await criarLoja(conta)
    clienteA = await criarCliente(lojaA)
    clienteB = await criarCliente(lojaB)
  })

  afterAll(async () => {
    await app?.close()
    await poolSuper.query('delete from public.eventos where loja_id = any($1::uuid[])', [[lojaA, lojaB]]).catch(() => {})
    await limpar(c)
    await fecharPools()
  })

  function chamar(user: string | null, payload: object) {
    return app.inject({
      method: 'POST',
      url: '/v1/plataforma-lgpd/anonimizar-cliente',
      headers: user ? { authorization: `Bearer ${user}` } : {},
      payload,
    })
  }

  it('sem login 401 e suporte sem a permissão 403', async () => {
    expect((await chamar(null, { telefone: TELEFONE, motivo: 'pedido do titular' })).statusCode).toBe(401)
    expect((await chamar(suporte, { telefone: TELEFONE, motivo: 'pedido do titular' })).statusCode).toBe(403)
  })

  it('telefone inválido 422 e cliente inexistente 404', async () => {
    const ruim = await chamar(operador, { telefone: '123', motivo: 'pedido do titular' })
    expect(ruim.statusCode).toBe(422)
    const outro = await chamar(operador, { telefone: '+5511912345678', motivo: 'pedido do titular' })
    expect(outro.statusCode).toBe(404)
  })

  it('anonimiza o titular em todas as lojas só pelo telefone, mantém os pedidos e grava evento sem dado pessoal', async () => {
    const res = await chamar(operador, { telefone: TELEFONE, motivo: 'pedido do titular por e-mail' })
    expect(res.statusCode).toBe(200)
    expect(res.headers['cache-control']).toBe('no-store')
    expect(res.json()).toEqual({ lojas_anonimizadas: 2, enderecos_anonimizados: 2, pedidos_mantidos: 2 })

    const { rows: [cli] } = await poolSuper.query(
      'select nome, telefone_hash, telefone_cifrado, documento_cifrado, documento_resumo from public.clientes where id = $1',
      [clienteA],
    )
    expect(cli.nome).toBe('Cliente anonimizado')
    expect(cli.telefone_cifrado).toBeNull()
    expect(cli.documento_cifrado).toBeNull()
    expect(cli.documento_resumo).toBeNull()
    expect(cli.telefone_hash).toMatch(/^[0-9a-f]{64}$/)
    expect(cli.telefone_hash).not.toBe(cifra.hashTelefone(TELEFONE))

    const { rows: [end] } = await poolSuper.query(
      'select apelido, logradouro, numero, bairro, cidade, uf, cep from public.enderecos where cliente_id = $1',
      [clienteA],
    )
    expect(end.logradouro).toBe('Endereço removido (LGPD)')
    expect([end.apelido, end.numero, end.bairro, end.cidade, end.uf, end.cep]).toEqual([null, null, null, null, null, null])

    const { rows: pedidos } = await poolSuper.query('select id from public.pedidos where cliente_id = $1', [clienteA])
    expect(pedidos).toHaveLength(1)

    // Texto digitado pelo cliente e as mensagens de saída somem; as linhas ficam (helena-l12-lgpd-saida).
    const { rows: msgs } = await poolSuper.query(
      `select m.direcao, m.conteudo, m.transcricao from public.mensagens m
         join public.conversas c on c.id = m.conversa_id where c.cliente_id = $1 order by m.direcao`,
      [clienteA],
    )
    expect(msgs).toHaveLength(2)
    expect(msgs[0]).toMatchObject({ direcao: 'entrada', conteudo: '[removido (LGPD)]', transcricao: null })
    expect(msgs[1]).toMatchObject({ direcao: 'saida', conteudo: '[removido (LGPD)]' })
    const { rows: envs } = await poolSuper.query(
      'select payload, status from public.envios where cliente_id = $1 order by criado_em, id',
      [clienteA],
    )
    expect(envs).toHaveLength(2)
    const textoEnvios = JSON.stringify(envs.map((x) => x.payload))
    expect(textoEnvios).not.toContain('Maria')
    expect(textoEnvios).not.toContain('Rua das Flores')
    expect(envs.map((x) => x.status).sort()).toEqual(['cancelado', 'enviado'])
    const { rows: [envB] } = await poolSuper.query('select payload from public.envios where cliente_id = $1 limit 1', [clienteB])
    expect(JSON.stringify(envB.payload)).not.toContain('Maria')
    const { rows: [conv] } = await poolSuper.query('select contexto from public.conversas where cliente_id = $1', [clienteA])
    expect(conv.contexto).toEqual({})
    const { rows: [ped] } = await poolSuper.query('select observacao from public.pedidos where cliente_id = $1', [clienteA])
    expect(ped.observacao).toBe('Observação removida (LGPD)')
    // A outra loja também perde mensagens e observação.
    const { rows: [pb] } = await poolSuper.query('select observacao from public.pedidos where cliente_id = $1', [clienteB])
    expect(pb.observacao).toBe('Observação removida (LGPD)')
    const { rows: [mb] } = await poolSuper.query(
      `select m.conteudo from public.mensagens m join public.conversas c on c.id = m.conversa_id
        where c.cliente_id = $1 and m.direcao = 'entrada'`,
      [clienteB],
    )
    expect(mb.conteudo).not.toContain('Maria')

    // A outra loja, com o mesmo telefone, também é anonimizada (o direito é da pessoa, não da loja).
    const { rows: [b] } = await poolSuper.query('select nome, telefone_cifrado from public.clientes where id = $1', [clienteB])
    expect(b.nome).toBe('Cliente anonimizado')
    expect(b.telefone_cifrado).toBeNull()

    const { rows: ev } = await poolSuper.query(
      "select ator, loja_id, entidade_id, detalhes from public.eventos where tipo = 'cliente.anonimizado' and loja_id = $1",
      [lojaA],
    )
    expect(ev).toHaveLength(1)
    const { rows: evB } = await poolSuper.query(
      "select entidade_id from public.eventos where tipo = 'cliente.anonimizado' and loja_id = $1", [lojaB],
    )
    expect(evB.map((e) => e.entidade_id)).toEqual([clienteB])
    expect(ev[0].ator).toBe('operador')
    expect(ev[0].entidade_id).toBe(clienteA)
    const texto = JSON.stringify(ev[0].detalhes)
    expect(texto).not.toContain('987654321')
    expect(texto).not.toContain('Maria')
    expect(ev[0].detalhes.motivo).toBe('pedido do titular por e-mail')

    // Repetir com o mesmo telefone: o cliente já não é achado.
    expect((await chamar(operador, { telefone: TELEFONE, motivo: 'repetido' })).statusCode).toBe(404)
  })
})
