// Integracao + seguranca do modulo fiscal. Testes de banco rodam no Postgres LOCAL (whaviso_dev,
// PGDATABASE sobrepoe) e se PULAM com aviso se o banco nao estiver acessivel.
import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest'
import { randomUUID } from 'node:crypto'
import { falha, FakeClienteFiscal, Permanente, Transitorio } from '@whaviso/shared/clientes'
import { criarPool, criarPoolSuper, bancoDoWorker, HOST } from '../../../../../test-support/banco'
import { construirApp } from '../../app'
import { envSchema } from '../../env'
import { verificadorFake } from '../../../test/app'
import { criarCifra } from '@whaviso/shared/cifra'
import { criarCifraFiscal } from './cifra'
import { criarRotasFiscal, fiscalRoutes } from './routes'
import type { DepsFiscal } from './service'

const poolApi = criarPool('whaviso_api', 'whaviso_api_dev', 3)
const poolSuper = criarPoolSuper(3)

async function bancoAcessivel(): Promise<boolean> {
  try {
    await poolApi.query('select 1')
    await poolSuper.query('select 1')
    await poolSuper.query('select 1 from public.documentos_fiscais limit 1')
    return true
  } catch {
    return false
  }
}

const SEGREDO = 'tok-SENTINELA-EMISSOR-FISCAL-NAO-VAZA-0123456789'
const MASTER_KEY = 'fiscal-master-key-de-teste-0123456789-abcdef'
const cifra = criarCifraFiscal(MASTER_KEY)
const cifraPii = criarCifra('master-key-geral-de-teste-0123456789-abcdef')

const env = envSchema.parse({
  DATABASE_URL: `postgresql://whaviso_api:whaviso_api_dev@${HOST}:5432/${bancoDoWorker()}`,
  SUPABASE_URL: 'https://exemplo.supabase.co',
  APP_URL: 'http://localhost:5173',
  RATE_LIMIT_DESLIGADO: 'true',
})

async function montarApp(deps: DepsFiscal) {
  return construirApp({
    env, pool: poolApi, logger: false, verificador: verificadorFake,
    modulos: [{ prefixo: 'fiscal', plugin: criarRotasFiscal(deps) }],
  })
}

interface Fixtura { contaId: string; userId: string; lojaId: string; outraLojaId: string }
const usuarios: string[] = []
const contas: string[] = []

async function seed(papel: 'dono' | 'gerente' | 'atendente'): Promise<Fixtura> {
  const userId = randomUUID()
  await poolSuper.query('insert into auth.users (id) values ($1)', [userId])
  usuarios.push(userId)
  const contaId = randomUUID()
  await poolSuper.query('insert into public.contas (id, dono_user_id, nome) values ($1,$2,$3)', [contaId, userId, 'Conta de teste'])
  contas.push(contaId)
  const lojaId = randomUUID()
  const outraLojaId = randomUUID()
  for (const id of [lojaId, outraLojaId]) {
    await poolSuper.query('insert into public.lojas (id, conta_id, nome, ativo) values ($1,$2,$3,true)', [id, contaId, 'Loja de teste'])
  }
  await poolSuper.query(
    'insert into public.membros (conta_id, loja_id, user_id, papel, ativo) values ($1,$2,$3,$4,true)',
    [contaId, lojaId, userId, papel],
  )
  return { contaId, userId, lojaId, outraLojaId }
}

/** Cria categoria + item de catalogo e  seu dado fiscal. Devolve o item_id. */
async function itemCatalogo(lojaId: string, comFiscal: boolean): Promise<string> {
  const { rows: cat } = await poolSuper.query<{ id: string }>(
    `insert into public.categorias (loja_id, nome) values ($1,'Pizzas') returning id`,
    [lojaId],
  )
  const { rows: it } = await poolSuper.query<{ id: string }>(
    `insert into public.itens (loja_id, categoria_id, nome, preco_centavos) values ($1,$2,'Pizza',3500) returning id`,
    [lojaId, cat[0]!.id],
  )
  if (comFiscal) {
    await poolSuper.query(
      `insert into public.itens_fiscais (loja_id, item_id, ncm, cfop, origem, unidade, csosn)
       values ($1,$2,'21069090','5102',0,'UN','102')`,
      [lojaId, it[0]!.id],
    )
  }
  return it[0]!.id
}

async function pedido(lojaId: string, status = 'novo', comItens = true, comFiscal = true): Promise<string> {
  const { rows } = await poolSuper.query<{ id: string }>(
    `insert into public.pedidos (loja_id, codigo, status, subtotal_centavos, total_centavos)
     values ($1,$2,$3,3500,3500) returning id`,
    [lojaId, `F${Math.floor(Math.random() * 1e6)}`, status],
  )
  const id = rows[0]!.id
  if (comItens) {
    const itemId = comFiscal ? await itemCatalogo(lojaId, true) : null
    await poolSuper.query(
      `insert into public.itens_pedido (pedido_id, loja_id, item_id, nome_snapshot, preco_unitario_centavos, quantidade, total_centavos)
       values ($1,$2,$3,'Pizza',3500,1,3500)`,
      [id, lojaId, itemId],
    )
  }
  return id
}

const hdr = (f: Fixtura, loja = f.lojaId) => ({ authorization: `Bearer ${f.userId}`, 'x-loja-id': loja })
const CONFIG = { credencial: SEGREDO, cnpj: '12345678000195', regime: 'simples_nacional' }

let disponivel = false
beforeAll(async () => {
  disponivel = await bancoAcessivel()
  if (!disponivel) console.warn('[fiscal] banco indisponivel (ou migration 0051 nao aplicada): testes de integracao pulados')
})
afterEach(async () => {
  for (const c of contas.splice(0)) await poolSuper.query('delete from public.contas where id=$1', [c]).catch(() => {})
  for (const u of usuarios.splice(0)) await poolSuper.query('delete from auth.users where id=$1', [u]).catch(() => {})
})
afterAll(async () => {
  await poolApi.end().catch(() => {})
  await poolSuper.end().catch(() => {})
})

describe('config fiscal', () => {
  it('sem config: configurada=false; PUT grava cifrado e nao devolve a credencial', async () => {
    if (!disponivel) return
    const f = await seed('dono')
    const app = await montarApp({ cifra, cifraPii, emissor: new FakeClienteFiscal() })
    const vazio = await app.inject({ method: 'GET', url: '/v1/fiscal/config', headers: hdr(f) })
    expect(vazio.statusCode).toBe(200)
    expect(vazio.json().configurada).toBe(false)

    const put = await app.inject({ method: 'PUT', url: '/v1/fiscal/config', headers: hdr(f), payload: CONFIG })
    expect(put.statusCode).toBe(200)
    expect(put.json()).toMatchObject({ configurada: true, ultimos4: '6789', serie_nfce: 1, ambiente: 'homologacao' })
    expect(put.body).not.toContain(SEGREDO)

    const { rows } = await poolSuper.query('select credencial_cifrada from public.fiscal_config where loja_id=$1', [f.lojaId])
    expect(Buffer.from(rows[0].credencial_cifrada).toString('latin1')).not.toContain(SEGREDO)
    expect((await app.inject({ method: 'GET', url: '/v1/fiscal/config', headers: hdr(f) })).body).not.toContain(SEGREDO)
    await app.close()
  })

  it('so o dono escreve a config; gerente le; atendente nao alcanca; corpo estrito', async () => {
    if (!disponivel) return
    const g = await seed('gerente')
    const a = await seed('atendente')
    const app = await montarApp({ cifra, cifraPii, emissor: new FakeClienteFiscal() })
    expect((await app.inject({ method: 'PUT', url: '/v1/fiscal/config', headers: hdr(g), payload: CONFIG })).statusCode).toBe(403)
    expect((await app.inject({ method: 'GET', url: '/v1/fiscal/config', headers: hdr(g) })).statusCode).toBe(200)
    expect((await app.inject({ method: 'GET', url: '/v1/fiscal/config', headers: hdr(a) })).statusCode).toBe(403)
    const d = await seed('dono')
    const ruim = await app.inject({ method: 'PUT', url: '/v1/fiscal/config', headers: hdr(d), payload: { ...CONFIG, loja_id: d.outraLojaId } })
    expect(ruim.statusCode).toBeGreaterThanOrEqual(400)
    const cnpjRuim = await app.inject({ method: 'PUT', url: '/v1/fiscal/config', headers: hdr(d), payload: { ...CONFIG, cnpj: '123' } })
    expect(cnpjRuim.statusCode).toBeGreaterThanOrEqual(400)
    await app.close()
  })

  it('PATCH ajusta sem reenviar a credencial e desativa', async () => {
    if (!disponivel) return
    const f = await seed('dono')
    const app = await montarApp({ cifra, cifraPii, emissor: new FakeClienteFiscal() })
    await app.inject({ method: 'PUT', url: '/v1/fiscal/config', headers: hdr(f), payload: CONFIG })
    const p = await app.inject({ method: 'PATCH', url: '/v1/fiscal/config', headers: hdr(f), payload: { ambiente: 'producao', ativo: false } })
    expect(p.json()).toMatchObject({ ambiente: 'producao', ativo: false, configurada: false })
    await app.close()
  })
})

describe('documentos fiscais', () => {
  async function comConfig(emissor: FakeClienteFiscal, papel: 'dono' | 'gerente' = 'dono') {
    const f = await seed(papel)
    const app = await montarApp({ cifra, cifraPii, emissor })
    await poolSuper.query(
      `insert into public.fiscal_config (loja_id, credencial_cifrada, ultimos4, cnpj, regime)
       values ($1,$2,'6789','12345678000195','simples_nacional')`,
      [f.lojaId, cifra.cifrar(SEGREDO)],
    )
    return { f, app }
  }

  it('emite: grava emitido com chave e link, chama o emissor com a credencial decifrada', async () => {
    if (!disponivel) return
    const emissor = new FakeClienteFiscal()
    const { f, app } = await comConfig(emissor, 'gerente')
    const pid = await pedido(f.lojaId)
    const r = await app.inject({ method: 'POST', url: '/v1/fiscal/documentos', headers: hdr(f), payload: { pedido_id: pid, tipo: 'nfce' } })
    expect(r.statusCode).toBe(201)
    const d = r.json()
    expect(d).toMatchObject({ status: 'emitido', tipo: 'nfce', valor_total_centavos: 3500, tentativas: 1 })
    expect(d.chave).toMatch(/^[0-9]{44}$/)
    expect(d.link.startsWith('https://')).toBe(true)
    expect(emissor.chamadas).toHaveLength(1)
    expect(emissor.chamadas[0]!.emitente.credencial.revelar()).toBe(SEGREDO)
    expect(emissor.chamadas[0]!.pedido.itens[0]!.valorTotalCentavos).toBe(3500)
    expect(r.body).not.toContain(SEGREDO)

    const lista = await app.inject({ method: 'GET', url: '/v1/fiscal/documentos?status=emitido', headers: hdr(f) })
    expect(lista.json().itens).toHaveLength(1)
    const det = await app.inject({ method: 'GET', url: `/v1/fiscal/documentos/${d.id}`, headers: hdr(f) })
    expect(det.statusCode).toBe(200)
    await app.close()
  })

  it('CPF/CNPJ do comprador: aceita com mascara, repassa so digitos ao emissor, rejeita digito errado', async () => {
    if (!disponivel) return
    const emissor = new FakeClienteFiscal()
    const { f, app } = await comConfig(emissor)
    const pid = await pedido(f.lojaId)
    const ruim = await app.inject({ method: 'POST', url: '/v1/fiscal/documentos', headers: hdr(f), payload: { pedido_id: pid, tipo: 'nfce', documento_comprador: '529.982.247-26' } })
    expect(ruim.statusCode).toBe(400)
    const ruimCnpj = await app.inject({ method: 'POST', url: '/v1/fiscal/documentos', headers: hdr(f), payload: { pedido_id: pid, tipo: 'nfce', documento_comprador: '11222333000182' } })
    expect(ruimCnpj.statusCode).toBe(400)
    expect(emissor.chamadas).toHaveLength(0)
    const ok = await app.inject({ method: 'POST', url: '/v1/fiscal/documentos', headers: hdr(f), payload: { pedido_id: pid, tipo: 'nfce', documento_comprador: '529.982.247-25' } })
    expect(ok.statusCode).toBe(201)
    expect(emissor.chamadas[0]!.documentoComprador).toBe('52998224725')
    await app.close()
  })

  it('sem CPF/CNPJ digitado, usa o documento guardado no cliente do pedido; o digitado vence', async () => {
    if (!disponivel) return
    const emissor = new FakeClienteFiscal()
    const { f, app } = await comConfig(emissor)
    const { rows } = await poolSuper.query<{ id: string }>(
      `insert into public.clientes (loja_id, telefone_hash, nome, documento_cifrado, documento_resumo)
       values ($1, $2, 'Escritório Alfa', $3, 'CNPJ final 0181') returning id`,
      [f.lojaId, 'a'.repeat(64), cifraPii.cifrar(Buffer.from('11222333000181', 'utf8'))],
    )
    const pid = await pedido(f.lojaId, 'entregue')
    await poolSuper.query('update public.pedidos set cliente_id = $1 where id = $2', [rows[0]!.id, pid])

    const lista = await app.inject({ method: 'GET', url: '/v1/fiscal/pedidos-emissiveis', headers: hdr(f) })
    expect(lista.json().itens[0]).toMatchObject({ cliente_nome: 'Escritório Alfa', documento_resumo: 'CNPJ final 0181' })
    expect(lista.body).not.toContain('11222333000181')

    const r = await app.inject({ method: 'POST', url: '/v1/fiscal/documentos', headers: hdr(f), payload: { pedido_id: pid, tipo: 'nfce' } })
    expect(r.statusCode).toBe(201)
    expect(emissor.chamadas[0]!.documentoComprador).toBe('11222333000181')
    await app.close()
  })

  it('sem CPF/CNPJ o emissor recebe a nota sem comprador identificado', async () => {
    if (!disponivel) return
    const emissor = new FakeClienteFiscal()
    const { f, app } = await comConfig(emissor)
    const pid = await pedido(f.lojaId)
    const r = await app.inject({ method: 'POST', url: '/v1/fiscal/documentos', headers: hdr(f), payload: { pedido_id: pid, tipo: 'nfce' } })
    expect(r.statusCode).toBe(201)
    expect(emissor.chamadas[0]!.documentoComprador).toBeUndefined()
    await app.close()
  })

  it('e idempotente: segunda emissao do mesmo pedido+tipo da 409 e nao chama o emissor', async () => {
    if (!disponivel) return
    const emissor = new FakeClienteFiscal()
    const { f, app } = await comConfig(emissor)
    const pid = await pedido(f.lojaId)
    const body = { pedido_id: pid, tipo: 'nfce' }
    await app.inject({ method: 'POST', url: '/v1/fiscal/documentos', headers: hdr(f), payload: body })
    const dup = await app.inject({ method: 'POST', url: '/v1/fiscal/documentos', headers: hdr(f), payload: body })
    expect(dup.statusCode).toBe(409)
    expect(dup.json().error.code).toBe('documento_ja_existe')
    expect(emissor.chamadas).toHaveLength(1)
    // outro tipo no mesmo pedido e permitido
    const nfse = await app.inject({ method: 'POST', url: '/v1/fiscal/documentos', headers: hdr(f), payload: { pedido_id: pid, tipo: 'nfse' } })
    expect(nfse.statusCode).toBe(201)
    await app.close()
  })

  it('falha do emissor vira documento erro (sem msg crua); retry reaproveita a linha', async () => {
    if (!disponivel) return
    const emissor = new FakeClienteFiscal().falharSempre(new Transitorio('detalhe interno do provedor com segredo', { codigo: 'timeout' }))
    const { f, app } = await comConfig(emissor)
    const pid = await pedido(f.lojaId)
    const body = { pedido_id: pid, tipo: 'nfce' }
    const r1 = await app.inject({ method: 'POST', url: '/v1/fiscal/documentos', headers: hdr(f), payload: body })
    expect(r1.statusCode).toBe(201)
    expect(r1.json()).toMatchObject({ status: 'erro', erro: 'emissor: timeout', chave: null })
    expect(r1.body).not.toContain('detalhe interno')

    emissor.falharSempre(undefined)
    const r2 = await app.inject({ method: 'POST', url: '/v1/fiscal/documentos', headers: hdr(f), payload: body })
    expect(r2.json()).toMatchObject({ status: 'emitido', tentativas: 2, erro: null, id: r1.json().id })
    await app.close()
  })

  it('rejeicao de negocio do emissor fica erro com motivo; link nao-https e descartado', async () => {
    if (!disponivel) return
    const rej = new FakeClienteFiscal({ resposta: { status: 'erro', chave: null, link: null, erro: 'CNPJ invalido' } })
    const { f, app } = await comConfig(rej)
    const pid = await pedido(f.lojaId)
    const r = await app.inject({ method: 'POST', url: '/v1/fiscal/documentos', headers: hdr(f), payload: { pedido_id: pid, tipo: 'nfce' } })
    expect(r.json()).toMatchObject({ status: 'erro', erro: 'CNPJ invalido' })

    const http = new FakeClienteFiscal({ resposta: { status: 'emitido', chave: 'abc123', link: 'http://inseguro.exemplo/x', erro: null } })
    const c2 = await comConfig(http)
    const pid2 = await pedido(c2.f.lojaId)
    const r2 = await c2.app.inject({ method: 'POST', url: '/v1/fiscal/documentos', headers: hdr(c2.f), payload: { pedido_id: pid2, tipo: 'nfce' } })
    expect(r2.json()).toMatchObject({ status: 'emitido', link: null, chave: 'abc123' })
    await app.close()
    await c2.app.close()
  })

  it('regras: sem config 422; rascunho 422; sem itens 422; pedido de outra loja 404', async () => {
    if (!disponivel) return
    const semCfg = await seed('dono')
    const appA = await montarApp({ cifra, cifraPii, emissor: new FakeClienteFiscal() })
    const p0 = await pedido(semCfg.lojaId)
    const r0 = await appA.inject({ method: 'POST', url: '/v1/fiscal/documentos', headers: hdr(semCfg), payload: { pedido_id: p0, tipo: 'nfce' } })
    expect(r0.statusCode).toBe(422)
    expect(r0.json().error.code).toBe('fiscal_nao_configurado')

    const { f, app } = await comConfig(new FakeClienteFiscal())
    const post = (pedido_id: string, h = hdr(f)) =>
      app.inject({ method: 'POST', url: '/v1/fiscal/documentos', headers: h, payload: { pedido_id, tipo: 'nfce' } })
    expect((await post(await pedido(f.lojaId, 'rascunho'))).json().error.code).toBe('pedido_nao_emissivel')
    expect((await post(await pedido(f.lojaId, 'novo', false))).json().error.code).toBe('pedido_sem_itens')
    // pedido da OUTRA loja da mesma conta: nao e visivel pelo escopo da loja ativa
    expect((await post(await pedido(f.outraLojaId))).statusCode).toBe(404)
    await appA.close()
    await app.close()
  })

  it('isolamento: documento de uma loja nao aparece para outra', async () => {
    if (!disponivel) return
    const { f, app } = await comConfig(new FakeClienteFiscal())
    const pid = await pedido(f.lojaId)
    const r = await app.inject({ method: 'POST', url: '/v1/fiscal/documentos', headers: hdr(f), payload: { pedido_id: pid, tipo: 'nfce' } })
    const outro = await seed('dono')
    const det = await app.inject({ method: 'GET', url: `/v1/fiscal/documentos/${r.json().id}`, headers: hdr(outro) })
    expect(det.statusCode).toBe(404)
    expect((await app.inject({ method: 'GET', url: '/v1/fiscal/documentos', headers: hdr(outro) })).json().itens).toHaveLength(0)
    await app.close()
  })
})

describe('dado fiscal por item', () => {
  async function comConfig(emissor: FakeClienteFiscal) {
    const f = await seed('dono')
    const app = await montarApp({ cifra, cifraPii, emissor })
    await poolSuper.query(
      `insert into public.fiscal_config (loja_id, credencial_cifrada, ultimos4, cnpj, regime)
       values ($1,$2,'6789','12345678000195','simples_nacional')`,
      [f.lojaId, cifra.cifrar(SEGREDO)],
    )
    return { f, app }
  }

  it('NFC-e com item sem dado fiscal nao emite: barra com 422 e nomeia o item', async () => {
    if (!disponivel) return
    const emissor = new FakeClienteFiscal()
    const { f, app } = await comConfig(emissor)
    const pid = await pedido(f.lojaId, 'entregue', true, false) // item sem itens_fiscais
    const r = await app.inject({ method: 'POST', url: '/v1/fiscal/documentos', headers: hdr(f), payload: { pedido_id: pid, tipo: 'nfce' } })
    expect(r.statusCode).toBe(422)
    expect(r.json().error.code).toBe('itens_sem_dado_fiscal')
    expect(r.json().error.message).toContain('Pizza')
    // Nao chamou o emissor nem reservou documento (barrado antes).
    expect(emissor.chamadas).toHaveLength(0)
    expect((await app.inject({ method: 'GET', url: '/v1/fiscal/documentos', headers: hdr(f) })).json().itens).toHaveLength(0)
    // NFS-e nao exige dado por item: emite normalmente.
    const nfse = await app.inject({ method: 'POST', url: '/v1/fiscal/documentos', headers: hdr(f), payload: { pedido_id: pid, tipo: 'nfse' } })
    expect(nfse.statusCode).toBe(201)
    expect(nfse.json().status).toBe('emitido')
    await app.close()
  })

  it('a emissao de NFC-e repassa o item COM NCM/CFOP/CSOSN e origem ao emissor', async () => {
    if (!disponivel) return
    const emissor = new FakeClienteFiscal()
    const { f, app } = await comConfig(emissor)
    const pid = await pedido(f.lojaId, 'entregue', true, true)
    const r = await app.inject({ method: 'POST', url: '/v1/fiscal/documentos', headers: hdr(f), payload: { pedido_id: pid, tipo: 'nfce' } })
    expect(r.statusCode).toBe(201)
    const item = emissor.chamadas[0]!.pedido.itens[0]!
    expect(item).toMatchObject({ ncm: '21069090', cfop: '5102', origem: 0, unidade: 'UN', situacaoTributaria: '102' })
    await app.close()
  })

  it('GET /itens lista itens com o dado fiscal e flag completo; PUT /itens/:id faz upsert', async () => {
    if (!disponivel) return
    const { f, app } = await comConfig(new FakeClienteFiscal())
    const semFiscal = await itemCatalogo(f.lojaId, false)
    const lista0 = await app.inject({ method: 'GET', url: '/v1/fiscal/itens', headers: hdr(f) })
    expect(lista0.statusCode).toBe(200)
    const linha0 = lista0.json().itens.find((i: { item_id: string }) => i.item_id === semFiscal)
    expect(linha0).toMatchObject({ nome: 'Pizza', categoria_nome: 'Pizzas', completo: false, ncm: null })

    const put = await app.inject({
      method: 'PUT', url: `/v1/fiscal/itens/${semFiscal}`, headers: hdr(f),
      payload: { ncm: '21069090', cfop: '5102', origem: 0, unidade: 'UN', csosn: '102' },
    })
    expect(put.statusCode).toBe(200)
    expect(put.json()).toMatchObject({ item_id: semFiscal, ncm: '21069090', completo: true })
    // idempotente: segundo PUT atualiza (sem erro de unique)
    const put2 = await app.inject({
      method: 'PUT', url: `/v1/fiscal/itens/${semFiscal}`, headers: hdr(f),
      payload: { ncm: '19059090', cfop: '5102', origem: 0, unidade: 'UN', csosn: '102' },
    })
    expect(put2.json().ncm).toBe('19059090')

    // item de outra loja: 404 (escopo)
    const outraItem = await itemCatalogo(f.outraLojaId, false)
    const alheio = await app.inject({
      method: 'PUT', url: `/v1/fiscal/itens/${outraItem}`, headers: hdr(f),
      payload: { ncm: '21069090', cfop: '5102', origem: 0, unidade: 'UN', csosn: '102' },
    })
    expect(alheio.statusCode).toBe(404)
    await app.close()
  })

  it('POST /itens/lote aplica o mesmo dado a varios itens e e tudo ou nada (tema 34)', async () => {
    if (!disponivel) return
    const { f, app } = await comConfig(new FakeClienteFiscal())
    const a = await itemCatalogo(f.lojaId, false)
    const b = await itemCatalogo(f.lojaId, false)
    const dados = { ncm: '21069090', cfop: '5102', origem: 0, unidade: 'UN', csosn: '102' }
    const ok = await app.inject({ method: 'POST', url: '/v1/fiscal/itens/lote', headers: hdr(f), payload: { item_ids: [a, b, a], dados } })
    expect(ok.statusCode).toBe(200)
    expect(ok.json()).toEqual({ aplicados: 2 })
    const lista = (await app.inject({ method: 'GET', url: '/v1/fiscal/itens', headers: hdr(f) })).json().itens
    for (const id of [a, b]) expect(lista.find((i: { item_id: string }) => i.item_id === id)).toMatchObject({ ncm: '21069090', completo: true })

    // um item de outra loja derruba o lote inteiro: nenhum item muda
    const c = await itemCatalogo(f.lojaId, false)
    const alheio = await itemCatalogo(f.outraLojaId, false)
    const falha = await app.inject({
      method: 'POST', url: '/v1/fiscal/itens/lote', headers: hdr(f),
      payload: { item_ids: [c, alheio], dados: { ...dados, ncm: '19059090' } },
    })
    expect(falha.statusCode).toBe(404)
    const depois = (await app.inject({ method: 'GET', url: '/v1/fiscal/itens', headers: hdr(f) })).json().itens
    expect(depois.find((i: { item_id: string }) => i.item_id === c)).toMatchObject({ ncm: null, completo: false })

    const vazio = await app.inject({ method: 'POST', url: '/v1/fiscal/itens/lote', headers: hdr(f), payload: { item_ids: [], dados } })
    expect(vazio.statusCode).toBe(400)
    await app.close()
  })

  it('dado fiscal e isolado por loja (nao vaza entre lojas)', async () => {
    if (!disponivel) return
    const { f, app } = await comConfig(new FakeClienteFiscal())
    await itemCatalogo(f.lojaId, true)
    const outro = await seed('dono')
    const appOutro = await montarApp({ cifra, cifraPii, emissor: new FakeClienteFiscal() })
    const lista = await appOutro.inject({ method: 'GET', url: '/v1/fiscal/itens', headers: hdr(outro) })
    expect(lista.json().itens).toHaveLength(0)
    await app.close()
    await appOutro.close()
  })
})

describe('pedidos elegiveis e emissao automatica', () => {
  async function comConfig(emissor: FakeClienteFiscal, auto: boolean) {
    const f = await seed('dono')
    const app = await montarApp({ cifra, cifraPii, emissor })
    await poolSuper.query(
      `insert into public.fiscal_config (loja_id, credencial_cifrada, ultimos4, cnpj, regime, auto_emitir)
       values ($1,$2,'6789','12345678000195','simples_nacional',$3)`,
      [f.lojaId, cifra.cifrar(SEGREDO), auto],
    )
    return { f, app }
  }

  it('GET /pedidos-emissiveis lista so os concluidos sem NFC-e', async () => {
    if (!disponivel) return
    const { f, app } = await comConfig(new FakeClienteFiscal(), false)
    const entregue = await pedido(f.lojaId, 'entregue', true, true)
    await pedido(f.lojaId, 'em_preparo', true, true) // nao concluido: fora
    const lista = await app.inject({ method: 'GET', url: '/v1/fiscal/pedidos-emissiveis', headers: hdr(f) })
    expect(lista.statusCode).toBe(200)
    const ids = lista.json().itens.map((p: { pedido_id: string }) => p.pedido_id)
    expect(ids).toContain(entregue)
    expect(ids).toHaveLength(1)
    await app.close()
  })

  it('POST /documentos/auto emite os concluidos, e idempotente e so com auto ligado', async () => {
    if (!disponivel) return
    const emissor = new FakeClienteFiscal()
    const { f, app } = await comConfig(emissor, true)
    const p1 = await pedido(f.lojaId, 'entregue', true, true)
    await pedido(f.lojaId, 'entregue', true, false) // sem dado fiscal: pulado, nao derruba o lote
    const r = await app.inject({ method: 'POST', url: '/v1/fiscal/documentos/auto', headers: hdr(f) })
    expect(r.statusCode).toBe(200)
    expect(r.json()).toMatchObject({ emitidos: 1, pulados: 1 })
    // segunda passada: o p1 ja tem documento, nada novo a emitir
    const r2 = await app.inject({ method: 'POST', url: '/v1/fiscal/documentos/auto', headers: hdr(f) })
    expect(r2.json().emitidos).toBe(0)
    const docs = await app.inject({ method: 'GET', url: '/v1/fiscal/documentos?status=emitido', headers: hdr(f) })
    expect(docs.json().itens.map((d: { pedido_id: string }) => d.pedido_id)).toContain(p1)
    await app.close()
  })

  it('auto desligado: 422 auto_emissao_desligada', async () => {
    if (!disponivel) return
    const { f, app } = await comConfig(new FakeClienteFiscal(), false)
    await pedido(f.lojaId, 'entregue', true, true)
    const r = await app.inject({ method: 'POST', url: '/v1/fiscal/documentos/auto', headers: hdr(f) })
    expect(r.statusCode).toBe(422)
    expect(r.json().error.code).toBe('auto_emissao_desligada')
    await app.close()
  })
})

describe('privilegios do banco', () => {
  it('api nao tem DELETE em fiscal_config nem em documentos_fiscais', async () => {
    if (!disponivel) return
    await expect(poolApi.query('delete from public.fiscal_config')).rejects.toThrow()
    await expect(poolApi.query('delete from public.documentos_fiscais')).rejects.toThrow()
  })
})

describe('stub de producao', () => {
  it('emissorNaoConfigurado devolve erro Permanente tipado', async () => {
    const { emissorNaoConfigurado } = await import('./config')
    const r = await emissorNaoConfigurado.emitir({} as never)
    expect(r).toEqual(falha(expect.objectContaining({ codigo: 'emissor_nao_configurado' })))
  })
})

describe('sem FISCAL_MASTER_KEY', () => {
  it('PUT /config devolve 503 configuracao_ausente com mensagem clara, nunca 500', async () => {
    if (!disponivel) return
    const guardada = process.env.FISCAL_MASTER_KEY
    delete process.env.FISCAL_MASTER_KEY
    const f = await seed('dono')
    const app = await construirApp({
      env, pool: poolApi, logger: false, verificador: verificadorFake,
      modulos: [{ prefixo: 'fiscal', plugin: fiscalRoutes }],
    })
    try {
      const r = await app.inject({ method: 'PUT', url: '/v1/fiscal/config', headers: hdr(f), payload: CONFIG })
      expect(r.statusCode).toBe(503)
      expect(r.json().error.code).toBe('configuracao_ausente')
      expect(r.json().error.message).toContain('suporte')
      expect(r.body).not.toContain('FISCAL_MASTER_KEY')
      expect(r.body).not.toContain(SEGREDO)
    } finally {
      await app.close()
      if (guardada !== undefined) process.env.FISCAL_MASTER_KEY = guardada
    }
  })
})

describe('cancelar nota (patricia-l8)', () => {
  async function emitida(emissor: FakeClienteFiscal, papel: 'dono' | 'gerente' = 'dono') {
    const f = await seed(papel)
    const app = await montarApp({ cifra, cifraPii, emissor })
    await poolSuper.query(
      `insert into public.fiscal_config (loja_id, credencial_cifrada, ultimos4, cnpj, regime)
       values ($1,$2,'6789','12345678000195','simples_nacional')`,
      [f.lojaId, cifra.cifrar(SEGREDO)],
    )
    const pid = await pedido(f.lojaId)
    const r = await app.inject({ method: 'POST', url: '/v1/fiscal/documentos', headers: hdr(f), payload: { pedido_id: pid, tipo: 'nfce' } })
    return { f, app, doc: r.json() as { id: string; cancelavel_ate: string | null } }
  }
  const cancelar = (app: Awaited<ReturnType<typeof montarApp>>, f: Fixtura, id: string, motivo: string) =>
    app.inject({ method: 'POST', url: `/v1/fiscal/documentos/${id}/cancelar`, headers: hdr(f), payload: { motivo } })

  it('a nota recém-emitida mostra até quando dá para cancelar (24 horas)', async () => {
    if (!disponivel) return
    const { app, doc } = await emitida(new FakeClienteFiscal())
    const horas = (Date.parse(doc.cancelavel_ate!) - Date.now()) / 3_600_000
    expect(horas).toBeGreaterThan(23.9)
    expect(horas).toBeLessThanOrEqual(24)
    await app.close()
  })

  it('cancela dentro do prazo: chama o emissor, vira cancelado e grava a auditoria com o motivo', async () => {
    if (!disponivel) return
    const emissor = new FakeClienteFiscal()
    const { f, app, doc } = await emitida(emissor, 'gerente')
    const motivo = 'Cliente desistiu do pedido na hora'
    const r = await cancelar(app, f, doc.id, motivo)
    expect(r.statusCode, r.body).toBe(200)
    expect(r.json()).toMatchObject({ status: 'cancelado', cancelamento_motivo: motivo, cancelavel_ate: null })
    expect(r.json().cancelado_em).toMatch(/^\d{4}-/)
    expect(emissor.cancelamentos).toHaveLength(1)
    expect(emissor.cancelamentos[0]).toMatchObject({ motivo, tipo: 'nfce' })
    expect(emissor.cancelamentos[0]!.emitente.credencial.revelar()).toBe(SEGREDO)
    const ev = await poolSuper.query(
      `select detalhes from public.eventos where entidade_id = $1 and tipo = 'documento_fiscal.cancelado'`, [doc.id],
    )
    expect(ev.rows).toHaveLength(1)
    expect(ev.rows[0].detalhes.motivo).toBe(motivo)
    // Cancelar de novo: 409, sem nova chamada ao emissor.
    const deNovo = await cancelar(app, f, doc.id, motivo)
    expect(deNovo.statusCode).toBe(409)
    expect(emissor.cancelamentos).toHaveLength(1)
    await app.close()
  })

  it('motivo com menos de 15 caracteres: 400 e o emissor nao e chamado', async () => {
    if (!disponivel) return
    const emissor = new FakeClienteFiscal()
    const { f, app, doc } = await emitida(emissor)
    const r = await cancelar(app, f, doc.id, 'curto demais')
    expect(r.statusCode).toBe(400)
    expect(emissor.cancelamentos).toHaveLength(0)
    await app.close()
  })

  it('fora das 24 horas: 422 explicando, sem chamar o emissor', async () => {
    if (!disponivel) return
    const emissor = new FakeClienteFiscal()
    const { f, app, doc } = await emitida(emissor)
    await poolSuper.query(`update public.documentos_fiscais set emitido_em = now() - interval '25 hours' where id = $1`, [doc.id])
    const r = await cancelar(app, f, doc.id, 'Esqueci de cancelar ontem mesmo')
    expect(r.statusCode).toBe(422)
    expect(r.json().error.code).toBe('fora_do_prazo_de_cancelamento')
    expect(r.json().error.message).toContain('24 horas')
    expect(emissor.cancelamentos).toHaveLength(0)
    const det = await app.inject({ method: 'GET', url: `/v1/fiscal/documentos/${doc.id}`, headers: hdr(f) })
    expect(det.json()).toMatchObject({ status: 'emitido', cancelavel_ate: null })
    await app.close()
  })

  it('o emissor recusa: a nota continua emitida, o motivo da recusa volta e a recusa fica na auditoria', async () => {
    if (!disponivel) return
    const emissor = new FakeClienteFiscal().cancelarComo({ status: 'erro', erro: 'Rejeição 501: prazo excedido na Sefaz' })
    const { f, app, doc } = await emitida(emissor)
    const r = await cancelar(app, f, doc.id, 'Pedido lançado em duplicidade')
    expect(r.statusCode).toBe(422)
    expect(r.json().error.message).toContain('prazo excedido')
    const det = await app.inject({ method: 'GET', url: `/v1/fiscal/documentos/${doc.id}`, headers: hdr(f) })
    expect(det.json().status).toBe('emitido')
    const ev = await poolSuper.query(
      `select 1 from public.eventos where entidade_id = $1 and tipo = 'documento_fiscal.cancelamento_recusado'`, [doc.id],
    )
    expect(ev.rows).toHaveLength(1)
    await app.close()
  })

  it('emissor real ainda sem a chamada de cancelamento: recusa com mensagem clara e a nota segue emitida', async () => {
    if (!disponivel) return
    const emissor = new FakeClienteFiscal()
    const { f, app, doc } = await emitida(emissor)
    emissor.falharSempre(new Permanente('x', { codigo: 'cancelamento_nao_disponivel' }))
    const r = await cancelar(app, f, doc.id, 'Cliente desistiu do pedido na hora')
    expect(r.statusCode).toBe(422)
    expect(r.json().error.message).toContain('painel do emissor')
    await app.close()
  })

  it('depois de cancelar, o mesmo pedido emite a nota substituta e o histórico guarda as duas', async () => {
    if (!disponivel) return
    const emissor = new FakeClienteFiscal()
    const { f, app, doc } = await emitida(emissor)
    const pedidoId = (await poolSuper.query(`select pedido_id from public.documentos_fiscais where id = $1`, [doc.id])).rows[0].pedido_id
    // Com a nota viva, emitir de novo segue barrado (409).
    const barrada = await app.inject({ method: 'POST', url: '/v1/fiscal/documentos', headers: hdr(f), payload: { pedido_id: pedidoId, tipo: 'nfce' } })
    expect(barrada.statusCode).toBe(409)
    expect(barrada.json().error.code).toBe('documento_ja_existe')

    expect((await cancelar(app, f, doc.id, 'Cliente pediu CPF na nota depois')).statusCode).toBe(200)
    const nova = await app.inject({ method: 'POST', url: '/v1/fiscal/documentos', headers: hdr(f), payload: { pedido_id: pedidoId, tipo: 'nfce' } })
    expect(nova.statusCode).toBe(201)
    expect(nova.json()).toMatchObject({ status: 'emitido', pedido_id: pedidoId })
    expect(nova.json().id).not.toBe(doc.id)
    // A referencia no emissor e outra: a Focus nao confunde com a nota cancelada.
    expect(emissor.chamadas.map((e) => e.referencia)).toEqual([doc.id, nova.json().id])

    const lista = await app.inject({ method: 'GET', url: `/v1/fiscal/documentos?pedido_id=${pedidoId}`, headers: hdr(f) })
    expect(lista.json().itens.map((d: { status: string }) => d.status).sort()).toEqual(['cancelado', 'emitido'])
    // Nao pode haver duas notas vivas para o mesmo pedido.
    const de_novo = await app.inject({ method: 'POST', url: '/v1/fiscal/documentos', headers: hdr(f), payload: { pedido_id: pedidoId, tipo: 'nfce' } })
    expect(de_novo.statusCode).toBe(409)
    await app.close()
  })

  it('nota com erro nao cancela; outra loja e atendente nao alcancam', async () => {
    if (!disponivel) return
    const emissor = new FakeClienteFiscal({ resposta: { status: 'erro', chave: null, link: null, erro: 'CNPJ invalido' } })
    const { f, app, doc } = await emitida(emissor)
    const r = await cancelar(app, f, doc.id, 'Cliente desistiu do pedido na hora')
    expect(r.statusCode).toBe(422)
    expect(r.json().error.code).toBe('documento_nao_cancelavel')
    const outro = await seed('dono')
    expect((await cancelar(app, outro, doc.id, 'Cliente desistiu do pedido na hora')).statusCode).toBe(404)
    const atendente = await seed('atendente')
    expect((await cancelar(app, atendente, doc.id, 'Cliente desistiu do pedido na hora')).statusCode).toBe(403)
    await app.close()
  })
})
