// Integracao do modulo pedidos contra o Postgres local (role whaviso_api).
// Cobre criacao manual com snapshot, kanban, transicoes, corrida, cancelamento de linha,
// impressao, realtime e seguranca (SEC-001/002/003/024/030/080/081).
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { poolApi, poolSuper } from '../../../test/db'
import {
  LOGRADOURO, NOME_CLIENTE, TELEFONE, chamar, corpoPadrao, encerrar, montarMundo, online, type Mundo,
} from './tests/harness'

const d = online ? describe : describe.skip
if (!online) console.warn('[pedidos] banco inacessivel: integracao PULADA.')

d('modulo pedidos (integracao)', () => {
  let m: Mundo
  beforeAll(async () => { m = await montarMundo() })
  afterAll(async () => { if (m) await encerrar(m) })

  const criar = async (extra: Record<string, unknown> = {}) => {
    const r = await chamar(m, m.dono, m.A.loja, 'POST', '/', corpoPadrao(m.A, extra))
    expect(r.status, JSON.stringify(r.corpo)).toBe(201)
    return r.corpo as { id: string; codigo: string; itens: { id: string }[] }
  }
  const mover = (id: string, para: string, motivo?: string, user = m.dono, loja = m.A.loja) =>
    chamar(m, user, loja, 'POST', `/${id}/status`, { para, ...(motivo ? { motivo } : {}), ...(para === 'entregue' ? { forma_pagamento: 'dinheiro' } : {}) })

  // Pedido de entrega so sai com motoboy atribuido (feito no despacho; aqui direto no banco).
  let motoboyA: { id: string; nome: string } | null = null
  const atribuirMotoboy = async (pedidoId: string) => {
    if (!motoboyA) {
      const cargo = (await poolSuper.query("select id from public.cargos where chave = 'motoboy' and loja_id is null")).rows[0].id
      const pessoa = (await poolSuper.query(
        'insert into public.pessoas (loja_id, nome, cargo_id) values ($1, $2, $3) returning id', [m.A.loja, 'Moto Teste', cargo],
      )).rows[0].id
      const id = (await poolSuper.query(
        'insert into public.motoboys (loja_id, nome, pessoa_id, ativo) values ($1, $2, $3, true) returning id', [m.A.loja, 'Moto Teste', pessoa],
      )).rows[0].id
      motoboyA = { id, nome: 'Moto Teste' }
    }
    await poolSuper.query('update public.pedidos set motoboy_id = $2, motoboy_nome = $3 where id = $1', [pedidoId, motoboyA.id, motoboyA.nome])
  }
  /** novo -> em_preparo -> pronto (+ motoboy, para entrega). */
  const deixarPronto = async (id: string, comMotoboy = true) => {
    expect((await mover(id, 'em_preparo')).status).toBe(200)
    expect((await mover(id, 'pronto')).status).toBe(200)
    if (comMotoboy) await atribuirMotoboy(id)
  }

  describe('criacao manual', () => {
    it('cria pedido novo com snapshot, totais em centavos e codigo SIGLA-AAMMDD-NNN', async () => {
      const p = await criar()
      const r = await chamar(m, m.dono, m.A.loja, 'GET', `/${p.id}`)
      expect(r.status).toBe(200)
      const c = r.corpo
      expect(c.status).toBe('novo')
      expect(c.origem).toBe('manual')
      expect(c.codigo).toMatch(/^[A-Z0-9]{2,5}-\d{6}-\d{3}$/)
      // (2000 + 500 grande + 300 bacon) x 2 = 5600; taxa 500
      expect(c.subtotal_centavos).toBe(5600)
      expect(c.total_centavos).toBe(5600 + 500)
      expect(c.itens[0].nome_snapshot).toBe('Burger')
      expect(c.itens[0].preco_unitario_centavos).toBe(2000)
      expect(c.itens[0].opcoes.map((o: { nome_snapshot: string }) => o.nome_snapshot).sort()).toEqual(['Bacon', 'Grande'])
      expect(c.cliente.telefone_mascarado).toMatch(/1234$/)
      expect(JSON.stringify(c)).not.toContain(TELEFONE)
      expect(c.destinos).toEqual(['em_preparo', 'pronto', 'entregue', 'problema', 'cancelado'])
    })

    it('pedido de entrega casa a zona pelo bairro do endereço (cida-r5-002)', async () => {
      const zona = (await poolSuper.query(
        `insert into public.zonas_entrega (loja_id, nome, tipo, bairro, taxa_cliente_centavos, valor_motoboy_centavos)
         values ($1,'Centro','bairro','centro',500,700) returning id`, [m.A.loja],
      )).rows[0].id
      try {
        const p = await criar()
        const linha = (await poolSuper.query('select zona_id from public.pedidos where id = $1', [p.id])).rows[0]
        expect(linha.zona_id).toBe(zona)
        const retirada = await chamar(m, m.dono, m.A.loja, 'POST', '/', corpoPadrao(m.A, { modalidade: 'retirada', endereco_id: undefined, taxa_entrega_centavos: 0 }))
        expect(retirada.status, JSON.stringify(retirada.corpo)).toBe(201)
        expect((await poolSuper.query('select zona_id from public.pedidos where id = $1', [retirada.corpo.id])).rows[0].zona_id).toBeNull()
      } finally {
        await poolSuper.query('update public.zonas_entrega set ativo = false where id = $1', [zona])
      }
    })
    it('codigos do dia sao sequenciais e unicos', async () => {
      const a = await criar()
      const b = await criar()
      expect(Number(b.codigo.split('-')[2])).toBe(Number(a.codigo.split('-')[2]) + 1)
    })

    it('o código leva a sigla da loja e não repete entre lojas da mesma conta', async () => {
      const a = await criar()
      const sigla = (await poolSuper.query('select sigla from public.lojas where id = $1', [m.A.loja])).rows[0].sigla
      expect(a.codigo.startsWith(`${sigla}-`)).toBe(true)
      // Pedido antigo (AAMMDD-NNN, sem sigla) continua legível e não atrapalha a sequência.
      await poolSuper.query(
        `insert into public.pedidos (loja_id, codigo, status, origem, subtotal_centavos, total_centavos)
         values ($1, '200101-007', 'entregue', 'manual', 100, 100)`, [m.A.loja])
      const b = await criar()
      expect(b.codigo.startsWith(`${sigla}-`)).toBe(true)
      expect(b.codigo).not.toBe(a.codigo)
    })

    it('criacoes simultaneas nao colidem no codigo (retry)', async () => {
      const rs = await Promise.all(Array.from({ length: 5 }, () =>
        chamar(m, m.dono, m.A.loja, 'POST', '/', corpoPadrao(m.A))))
      expect(rs.map((r) => r.status)).toEqual([201, 201, 201, 201, 201])
      expect(new Set(rs.map((r) => r.corpo.codigo)).size).toBe(5)
    })

    it('marca ultimo_uso_em do endereco e emite auditoria sem PII', async () => {
      const p = await criar()
      const e = await poolSuper.query('select ultimo_uso_em from public.enderecos where id = $1', [m.A.endereco])
      expect(e.rows[0].ultimo_uso_em).not.toBeNull()
      const ev = await poolSuper.query(
        "select detalhes from public.eventos where tipo = 'pedido.criado' and entidade_id = $1", [p.id])
      const txt = JSON.stringify(ev.rows)
      expect(ev.rowCount).toBe(1)
      expect(txt).not.toContain(NOME_CLIENTE)
      expect(txt).not.toContain(LOGRADOURO)
    })

    it('retirada: sem endereco e sem taxa; entrega exige endereco', async () => {
      const ret = await chamar(m, m.dono, m.A.loja, 'POST', '/', corpoPadrao(m.A, { modalidade: 'retirada', endereco_id: undefined, taxa_entrega_centavos: 0 }))
      expect(ret.status).toBe(201)
      expect(ret.corpo.total_centavos).toBe(ret.corpo.subtotal_centavos)
      expect(ret.corpo.endereco).toBeNull()
      const comTaxa = await chamar(m, m.dono, m.A.loja, 'POST', '/', corpoPadrao(m.A, { modalidade: 'retirada', endereco_id: undefined }))
      expect(comTaxa.status).toBe(422)
      const semEnd = await chamar(m, m.dono, m.A.loja, 'POST', '/', corpoPadrao(m.A, { endereco_id: undefined }))
      expect(semEnd.status).toBe(422)
      expect(semEnd.corpo.error.code).toBe('endereco_obrigatorio')
    })

    it('erros do montador viram 422 no envelope', async () => {
      const semTamanho = corpoPadrao(m.A, { itens: [{ item_id: m.A.cardapio.burger, quantidade: 1, opcoes_ids: [] }] })
      const r = await chamar(m, m.dono, m.A.loja, 'POST', '/', semTamanho)
      expect(r.status).toBe(422)
      expect(r.corpo.error.code).toBe('grupo_obrigatorio')
    })

    it('SEC-081: Zod rejeita preco do cliente, quantidade <= 0, enum invalido e loja_id no corpo', async () => {
      const base = corpoPadrao(m.A)
      const item = base.itens[0]!
      const casos: Record<string, unknown>[] = [
        { ...base, itens: [{ ...item, preco_centavos: 1 }] },
        { ...base, total_centavos: 1 },
        { ...base, itens: [{ ...item, quantidade: 0 }] },
        { ...base, itens: [{ ...item, quantidade: -1 }] },
        { ...base, modalidade: 'voando' },
        { ...base, loja_id: m.B.loja },
        { ...base, taxa_entrega_centavos: -5 },
        { ...base, taxa_entrega_centavos: 1.5 },
        { ...base, itens: [] },
      ]
      for (const c of casos) {
        const r = await chamar(m, m.dono, m.A.loja, 'POST', '/', c)
        expect(r.status, JSON.stringify(c)).toBe(400)
        expect(r.corpo.error.code).toBe('entrada_invalida')
      }
    })
  })

  describe('snapshot', () => {
    it('mudar nome/preco no cardapio depois nao altera o pedido nem a impressao', async () => {
      const p = await criar()
      const antes = (await chamar(m, m.dono, m.A.loja, 'GET', `/${p.id}`)).corpo
      const impAntes = (await chamar(m, m.dono, m.A.loja, 'GET', `/${p.id}/impressao?formato=texto`)).corpo.conteudo
      await poolSuper.query("update public.itens set nome = 'Burger Premium', preco_centavos = 9999 where id = $1", [m.A.cardapio.burger])
      await poolSuper.query("update public.opcoes set nome = 'Gigante', preco_centavos = 7777 where id = $1", [m.A.cardapio.grande])
      const depois = (await chamar(m, m.dono, m.A.loja, 'GET', `/${p.id}`)).corpo
      expect(depois.itens).toEqual(antes.itens)
      expect(depois.total_centavos).toBe(antes.total_centavos)
      const impDepois = (await chamar(m, m.dono, m.A.loja, 'GET', `/${p.id}/impressao?formato=texto`)).corpo.conteudo
      expect(impDepois).toBe(impAntes)
      expect(impDepois).toContain('Burger')
      expect(impDepois).not.toContain('Premium')
      // novo pedido usa o preco vivo
      const novo = await criar()
      const n = (await chamar(m, m.dono, m.A.loja, 'GET', `/${novo.id}`)).corpo
      expect(n.itens[0].preco_unitario_centavos).toBe(9999)
      await poolSuper.query("update public.itens set nome = 'Burger', preco_centavos = 2000 where id = $1", [m.A.cardapio.burger])
      await poolSuper.query("update public.opcoes set nome = 'Grande', preco_centavos = 500 where id = $1", [m.A.cardapio.grande])
    })
  })

  describe('kanban e transicoes', () => {
    it('rascunho do atendente nao aparece no kanban; confirmar faz aparecer', async () => {
      const r = await poolSuper.query(
        `insert into public.pedidos (loja_id, codigo, status, origem, subtotal_centavos, total_centavos)
         values ($1, 'RASC-1', 'rascunho', 'whatsapp', 100, 100) returning id`, [m.A.loja])
      const id = r.rows[0].id as string
      const k1 = await chamar(m, m.dono, m.A.loja, 'GET', '/')
      const todos = (c: typeof k1) => Object.values(c.corpo.colunas as Record<string, { itens: { id: string }[] }>).flatMap((x) => x.itens.map((i) => i.id))
      expect(todos(k1)).not.toContain(id)
      // atendente (role de banco) so confirma rascunho -> novo; nao move novo -> em_preparo
      const cli = await poolSuper.connect()
      try {
        await cli.query('begin')
        await cli.query('set local role whaviso_atendente')
        const conf = await cli.query("update public.pedidos set status = 'novo' where id = $1", [id])
        expect(conf.rowCount).toBe(1)
        const mov = await cli.query("update public.pedidos set status = 'em_preparo' where id = $1", [id])
        expect(mov.rowCount).toBe(0)
        await cli.query('commit')
      } finally {
        cli.release()
      }
      const k2 = await chamar(m, m.dono, m.A.loja, 'GET', '/?limite=100')
      expect(todos(k2)).toContain(id)
    })

    it('fluxo feliz de entrega: novo -> em_preparo -> pronto -> saiu_entrega (com motoboy) -> entregue', async () => {
      const p = await criar()
      for (const para of ['em_preparo', 'pronto']) {
        const r = await mover(p.id, para)
        expect(r.status, para).toBe(200)
        expect(r.corpo.status).toBe(para)
      }
      // Sem motoboy atribuido, o pedido nao sai (regra do despacho) e o destino nem e oferecido.
      const pronto = (await chamar(m, m.dono, m.A.loja, 'GET', `/${p.id}`)).corpo
      expect(pronto.destinos).toEqual(['novo', 'em_preparo', 'entregue', 'problema', 'cancelado'])
      const sem = await mover(p.id, 'saiu_entrega')
      expect(sem.status).toBe(422)
      expect(sem.corpo.error.code).toBe('motoboy_obrigatorio')
      await atribuirMotoboy(p.id)
      for (const para of ['saiu_entrega', 'entregue']) {
        const r = await mover(p.id, para)
        expect(r.status, para).toBe(200)
        expect(r.corpo.status).toBe(para)
      }
      const f = (await chamar(m, m.dono, m.A.loja, 'GET', `/${p.id}`)).corpo
      expect(f.entregue_em).not.toBeNull()
      // Entregue ainda aceita "problema" (refeicao errada, item faltando).
      expect(f.destinos).toEqual(['novo', 'em_preparo', 'pronto', 'saiu_entrega', 'problema', 'cancelado'])
    })

    it('kanban: entrega fora da área e sem taxa só sai com confirmação, mesmo com zona de raio ativa', async () => {
      const raio = (await poolSuper.query(
        `insert into public.zonas_entrega (loja_id, nome, tipo, area, taxa_cliente_centavos, valor_motoboy_centavos)
         values ($1,'Raio 4 km','raio','{"centro":{"lat":-23.55,"lng":-46.63},"metros":4000}'::jsonb,1100,700) returning id`,
        [m.A.loja],
      )).rows[0].id
      try {
        const p = await criar()
        await deixarPronto(p.id)
        // Pedido sem zona e sem taxa: o dono decide antes de sair.
        await poolSuper.query(
          'update public.pedidos set taxa_entrega_centavos = 0, total_centavos = subtotal_centavos where id = $1', [p.id],
        )
        const barrado = await mover(p.id, 'saiu_entrega')
        expect(barrado.status).toBe(422)
        expect(barrado.corpo.error.code).toBe('fora_da_area_sem_taxa')
        expect((await chamar(m, m.dono, m.A.loja, 'GET', `/${p.id}`)).corpo.status).toBe('pronto')
        const ok = await chamar(m, m.dono, m.A.loja, 'POST', `/${p.id}/status`, { para: 'saiu_entrega', confirmar_fora_da_area: true })
        expect(ok.status, JSON.stringify(ok.corpo)).toBe(200)
        expect(ok.corpo.status).toBe('saiu_entrega')
      } finally {
        await poolSuper.query('update public.zonas_entrega set ativo = false where id = $1', [raio])
      }
    })

    it('mover livre: em_preparo vai direto a saiu_entrega (com motoboy) e a entregue', async () => {
      const p = await criar()
      await mover(p.id, 'em_preparo')
      expect((await mover(p.id, 'saiu_entrega')).status).toBe(422) // sem motoboy
      await atribuirMotoboy(p.id)
      expect((await mover(p.id, 'saiu_entrega')).status).toBe(200)
      const q = await criar()
      await mover(q.id, 'em_preparo')
      expect((await mover(q.id, 'entregue')).status).toBe(200)
    })

    describe('forma de pagamento no Entregue (tema 8)', () => {
      const entregar = (id: string, extra: Record<string, unknown> = {}) =>
        chamar(m, m.dono, m.A.loja, 'POST', `/${id}/status`, { para: 'entregue', ...extra })
      const linha = async (id: string) =>
        (await poolSuper.query('select status, forma_pagamento, troco_para_centavos, (fiado_em is not null) as fiado from public.pedidos where id = $1', [id])).rows[0]

      it('sem forma, sem fiado e sem pagamento: 422 forma_pagamento_obrigatoria e o status não muda', async () => {
        const p = await criar({ forma_pagamento: undefined })
        await deixarPronto(p.id)
        const r = await entregar(p.id)
        expect(r.status).toBe(422)
        expect(r.corpo.error.code).toBe('forma_pagamento_obrigatoria')
        expect((await linha(p.id)).status).toBe('pronto')
      })

      it('o pedido que já tem a forma entrega sem repetir o toque', async () => {
        const p = await criar({ forma_pagamento: 'pix' })
        await deixarPronto(p.id)
        expect((await entregar(p.id)).status).toBe(200)
        expect((await linha(p.id)).forma_pagamento).toBe('pix')
      })

      it('a forma escolhida no toque troca a informada e limpa o troco se não for dinheiro', async () => {
        const p = await criar({ forma_pagamento: 'dinheiro', troco_para_centavos: 10000 })
        await deixarPronto(p.id)
        expect((await entregar(p.id, { forma_pagamento: 'credito' })).status).toBe(200)
        expect(await linha(p.id)).toMatchObject({ status: 'entregue', forma_pagamento: 'credito', troco_para_centavos: null, fiado: false })
      })

      it('fiado no Entregue marca o pedido como fiado', async () => {
        const p = await criar({ forma_pagamento: undefined })
        await deixarPronto(p.id)
        expect((await entregar(p.id, { forma_pagamento: 'fiado' })).status).toBe(200)
        expect(await linha(p.id)).toMatchObject({ status: 'entregue', fiado: true })
      })

      it('em lote vale a mesma regra: sem forma o lote inteiro é recusado', async () => {
        const a = await criar({ forma_pagamento: undefined })
        const b = await criar({ forma_pagamento: 'dinheiro' })
        for (const x of [a, b]) await deixarPronto(x.id)
        const lote = (extra: Record<string, unknown>) =>
          chamar(m, m.dono, m.A.loja, 'POST', '/transicao', { pedido_ids: [a.id, b.id], para: 'entregue', ...extra })
        const r = await lote({})
        expect(r.status).toBe(422)
        expect((await linha(b.id)).status).toBe('pronto')
        expect((await lote({ forma_pagamento: 'pix' })).status).toBe(200)
        expect((await linha(a.id)).forma_pagamento).toBe('pix')
      })
    })

    it('retirada nao tem saiu_entrega; entrega pronta vai direto a entregue', async () => {
      const ret = (await chamar(m, m.dono, m.A.loja, 'POST', '/', corpoPadrao(m.A, { modalidade: 'retirada', endereco_id: undefined, taxa_entrega_centavos: 0 }))).corpo
      await deixarPronto(ret.id, false)
      expect((await mover(ret.id, 'saiu_entrega')).status).toBe(409)
      expect((await mover(ret.id, 'entregue')).status).toBe(200)
      const ent = await criar()
      await deixarPronto(ent.id)
      expect((await mover(ent.id, 'entregue')).status).toBe(200)
    })

    it('voltar etapas: cada transicao para tras funciona e nao baixa o estoque de novo', async () => {
      const p = await criar()
      await deixarPronto(p.id)
      await atribuirMotoboy(p.id)
      for (const para of ['saiu_entrega', 'pronto', 'em_preparo', 'novo', 'pronto']) {
        const r = await mover(p.id, para)
        expect(r.status, para).toBe(200)
        expect(r.corpo.status).toBe(para)
      }
      const mov = await poolSuper.query("select count(*)::int as n from public.movimentos_item_estoque where pedido_id = $1 and tipo = 'venda'", [p.id])
      expect(mov.rows[0].n).toBeLessThanOrEqual(1)
      // Kanban oferece todas as etapas (menos a atual) nas duas direcoes.
      const d = (await chamar(m, m.dono, m.A.loja, 'GET', `/${p.id}`)).corpo
      expect([...d.destinos].sort()).toEqual(['cancelado', 'em_preparo', 'entregue', 'novo', 'problema', 'saiu_entrega'])
    })

    it('rascunho so vira novo; ninguem volta a rascunho; repetir a mesma etapa da 409', async () => {
      const p = await criar()
      expect((await mover(p.id, 'novo')).status).toBe(409)
      expect((await mover(p.id, 'rascunho')).status).toBe(409)
      await mover(p.id, 'em_preparo')
      expect((await mover(p.id, 'rascunho')).status).toBe(409)
    })

    it('voltar de entregue pede confirmacao, tira do caixa e estorna o acerto do motoboy', async () => {
      const p = await criar()
      await deixarPronto(p.id)
      await mover(p.id, 'saiu_entrega')
      await mover(p.id, 'entregue')
      // O acerto materializa a entrega no ledger (aqui direto, como faz a tela de acerto).
      await poolSuper.query(
        `insert into public.motoboy_lancamentos (loja_id, motoboy_id, data, tipo, pedido_id, valor_centavos)
         values ($1, $2, current_date, 'entrega', $3, 700)`, [m.A.loja, motoboyA!.id, p.id])
      const barrado = await mover(p.id, 'pronto')
      expect(barrado.status).toBe(422)
      expect(barrado.corpo.error.code).toBe('confirmar_voltar_entregue')
      expect(barrado.corpo.error.message).toMatch(/caixa/)
      expect((await chamar(m, m.dono, m.A.loja, 'GET', `/${p.id}`)).corpo.status).toBe('entregue')
      const ok = await chamar(m, m.dono, m.A.loja, 'POST', `/${p.id}/status`, { para: 'pronto', confirmar_voltar_entregue: true })
      expect(ok.status, JSON.stringify(ok.corpo)).toBe(200)
      expect(ok.corpo.entregue_em).toBeNull()
      const saldo = async () => (await poolSuper.query(
        'select coalesce(sum(valor_centavos), 0)::int as s from public.motoboy_lancamentos where pedido_id = $1', [p.id])).rows[0].s
      expect(await saldo()).toBe(0)
      // Entregar de novo devolve o valor ao acerto (uma vez so).
      expect((await mover(p.id, 'saiu_entrega')).status).toBe(200)
      expect((await mover(p.id, 'entregue')).status).toBe(200)
      expect(await saldo()).toBe(700)
      expect((await mover(p.id, 'problema', 'refeicao errada')).status).toBe(200)
      expect(await saldo()).toBe(700)
    })

    it('voltar de entregue em lote tambem exige confirmacao', async () => {
      const p = await criar()
      await deixarPronto(p.id)
      await mover(p.id, 'saiu_entrega')
      await mover(p.id, 'entregue')
      const lote = (corpo: Record<string, unknown>) => chamar(m, m.dono, m.A.loja, 'POST', '/transicao', { pedido_ids: [p.id], para: 'em_preparo', ...corpo })
      const barrado = await lote({})
      expect(barrado.status).toBe(422)
      expect(barrado.corpo.error.code).toBe('confirmar_voltar_entregue')
      expect((await lote({ confirmar_voltar_entregue: true })).status).toBe(200)
    })

    it('problema exige motivo (422), grava motivo e permite retomar', async () => {
      const p = await criar()
      const sem = await mover(p.id, 'problema')
      expect(sem.status).toBe(422)
      expect(sem.corpo.error.code).toBe('motivo_obrigatorio')
      const ok = await mover(p.id, 'problema', 'cliente nao atendeu')
      expect(ok.status).toBe(200)
      expect(ok.corpo.problema_motivo).toBe('cliente nao atendeu')
      expect((await mover(p.id, 'em_preparo')).status).toBe(200)
      await mover(p.id, 'pronto')
      await atribuirMotoboy(p.id)
      await mover(p.id, 'saiu_entrega')
      await mover(p.id, 'entregue')
      // Entregue aceita problema, mas continua exigindo motivo.
      expect((await mover(p.id, 'problema')).status).toBe(422)
      const tarde = await mover(p.id, 'problema', 'refeicao errada')
      expect(tarde.status).toBe(200)
      expect(tarde.corpo.problema_motivo).toBe('refeicao errada')
      // Problema volta a qualquer etapa, inclusive novo (Mover livre).
      expect((await mover(p.id, 'novo')).status).toBe(200)
    })

    it('pedido que saiu por aplicativo (sem motoboy) volta de problema direto a saiu_entrega', async () => {
      const p = await criar()
      await deixarPronto(p.id, false)
      // Sem motoboy e sem aplicativo: saiu_entrega nao e oferecido nem aceito.
      expect((await mover(p.id, 'saiu_entrega')).status).toBe(422)
      await poolSuper.query('update public.pedidos set entrega_por_aplicativo = true where id = $1', [p.id])
      const det = await chamar(m, m.dono, m.A.loja, 'GET', `/${p.id}`)
      expect(det.corpo.destinos).toContain('saiu_entrega')
      expect((await mover(p.id, 'saiu_entrega')).status).toBe(200)
      expect((await mover(p.id, 'problema', 'entregador desistiu')).status).toBe(200)
      const volta = await mover(p.id, 'saiu_entrega')
      expect(volta.status).toBe(200)
      expect(volta.corpo.status).toBe('saiu_entrega')
      const lote = await chamar(m, m.dono, m.A.loja, 'POST', '/transicao', { pedido_ids: [p.id], para: 'problema', motivo: 'de novo' })
      expect(lote.status).toBe(200)
      const loteVolta = await chamar(m, m.dono, m.A.loja, 'POST', '/transicao', { pedido_ids: [p.id], para: 'saiu_entrega' })
      expect(loteVolta.status).toBe(200)
    })

    it('check do banco tambem barra problema sem motivo', async () => {
      const p = await criar()
      await expect(poolApi.query("update public.pedidos set status = 'problema' where id = $1", [p.id])).rejects.toThrow()
    })

    it('corrida: duas mudancas simultaneas, so uma vence', async () => {
      const p = await criar()
      const [a, b] = await Promise.all([mover(p.id, 'em_preparo'), mover(p.id, 'em_preparo')])
      expect([a.status, b.status].sort()).toEqual([200, 409])
    })

    it('kanban: colunas, filtros, paginacao por cursor e destinos', async () => {
      const lote = []
      for (let i = 0; i < 3; i++) lote.push(await criar())
      const k = await chamar(m, m.dono, m.A.loja, 'GET', '/?coluna=novo&limite=2')
      expect(k.status).toBe(200)
      expect(Object.keys(k.corpo.colunas)).toEqual(['novo'])
      expect(k.corpo.colunas.novo.itens).toHaveLength(2)
      expect(k.corpo.colunas.novo.proximoCursor).not.toBeNull()
      const p2 = await chamar(m, m.dono, m.A.loja, 'GET', `/?coluna=novo&limite=2&cursor=${k.corpo.colunas.novo.proximoCursor}`)
      const ids1 = k.corpo.colunas.novo.itens.map((i: { id: string }) => i.id)
      const ids2 = p2.corpo.colunas.novo.itens.map((i: { id: string }) => i.id)
      expect(ids2.some((i: string) => ids1.includes(i))).toBe(false)
      expect(lote.length).toBe(3)
      const card = k.corpo.colunas.novo.itens[0]
      expect(card.cliente_nome).toBe(NOME_CLIENTE)
      expect(card.destinos).toEqual(['em_preparo', 'pronto', 'entregue', 'problema', 'cancelado'])
      const ret = await chamar(m, m.dono, m.A.loja, 'GET', '/?modalidade=retirada&coluna=novo')
      expect(ret.corpo.colunas.novo.itens.every((i: { modalidade: string }) => i.modalidade === 'retirada')).toBe(true)
      const semCol = await chamar(m, m.dono, m.A.loja, 'GET', `/?cursor=${k.corpo.colunas.novo.proximoCursor}`)
      expect(semCol.status).toBe(400)
      const ruim = await chamar(m, m.dono, m.A.loja, 'GET', '/?coluna=novo&cursor=lixo')
      expect(ruim.status).toBe(400)
      const todas = await chamar(m, m.dono, m.A.loja, 'GET', '/')
      expect(Object.keys(todas.corpo.colunas)).toEqual(['novo', 'em_preparo', 'pronto', 'saiu_entrega', 'entregue', 'problema', 'cancelado'])
    })

    it('kanban: o resumo do endereço não repete o bairro que a rua já traz (cida-r18-001)', async () => {
      const ped = await criar()
      const end = (await poolSuper.query('select endereco_id as id from public.pedidos where id = $1', [ped.id])).rows[0].id
      await poolSuper.query(`update public.enderecos set logradouro = 'Rua Doutor Zuquim 100, Limão', numero = null, bairro = 'Limao' where id = $1`, [end])
      const k = await chamar(m, m.dono, m.A.loja, 'GET', '/?coluna=novo')
      const card = k.corpo.colunas.novo.itens.find((i: { id: string }) => i.id === ped.id)
      expect(card.endereco_resumo).toBe('Rua Doutor Zuquim 100, Limão')
      await poolSuper.query(`update public.enderecos set logradouro = 'Rua Doutor Zuquim', numero = '100', bairro = 'Limão' where id = $1`, [end])
      const k2 = await chamar(m, m.dono, m.A.loja, 'GET', '/?coluna=novo')
      expect(k2.corpo.colunas.novo.itens.find((i: { id: string }) => i.id === ped.id).endereco_resumo).toBe('Rua Doutor Zuquim, 100 · Limão')
    })
  })

  describe('repetir pedido inteiro (G13)', () => {
    it('cria um pedido novo espelhando os itens do anterior, reresolvendo preco de agora', async () => {
      const original = await criar()
      const det = (await chamar(m, m.dono, m.A.loja, 'GET', `/${original.id}`)).corpo
      const r = await chamar(m, m.dono, m.A.loja, 'POST', `/${original.id}/repetir`, {})
      expect(r.status, JSON.stringify(r.corpo)).toBe(201)
      expect(r.corpo.id).not.toBe(original.id)
      expect(r.corpo.status).toBe('novo')
      expect(r.corpo.origem).toBe('manual')
      // Mesmos itens e opcoes (snapshot), mesmos totais (cardapio inalterado).
      expect(r.corpo.subtotal_centavos).toBe(det.subtotal_centavos)
      expect(r.corpo.total_centavos).toBe(det.total_centavos)
      expect(r.corpo.itens.map((i: { nome_snapshot: string }) => i.nome_snapshot)).toEqual(
        det.itens.map((i: { nome_snapshot: string }) => i.nome_snapshot))
      expect(r.corpo.itens[0].opcoes.map((o: { nome_snapshot: string }) => o.nome_snapshot).sort()).toEqual(['Bacon', 'Grande'])
      expect(r.corpo.cliente.id).toBe(det.cliente.id)
      expect(r.corpo.endereco.id).toBe(det.endereco.id)
      // Auditoria carrega a origem (repetido_de), sem PII.
      const ev = await poolSuper.query(
        "select detalhes from public.eventos where tipo = 'pedido.criado' and entidade_id = $1", [r.corpo.id])
      expect(ev.rows[0].detalhes.repetido_de).toBe(original.id)
      expect(JSON.stringify(ev.rows)).not.toContain(NOME_CLIENTE)
    })

    it('reresolve o preco atual do cardapio ao repetir', async () => {
      const original = await criar()
      await poolSuper.query('update public.itens set preco_centavos = 3000 where id = $1', [m.A.cardapio.burger])
      try {
        const r = await chamar(m, m.dono, m.A.loja, 'POST', `/${original.id}/repetir`, {})
        expect(r.status).toBe(201)
        // (3000 + 500 grande + 300 bacon) x 2 = 7600 ; original era 5600
        expect(r.corpo.subtotal_centavos).toBe(7600)
        expect(r.corpo.itens[0].preco_unitario_centavos).toBe(3000)
      } finally {
        await poolSuper.query('update public.itens set preco_centavos = 2000 where id = $1', [m.A.cardapio.burger])
      }
    })

    it('rejeita 422 quando um item do anterior nao e mais pedivel, dizendo qual', async () => {
      const original = await criar()
      await poolSuper.query('update public.itens set ativo = false where id = $1', [m.A.cardapio.burger])
      try {
        const r = await chamar(m, m.dono, m.A.loja, 'POST', `/${original.id}/repetir`, {})
        expect(r.status).toBe(422)
        expect(r.corpo.error.code).toBe('itens_indisponiveis')
        expect(r.corpo.error.message).toContain('Burger')
      } finally {
        await poolSuper.query('update public.itens set ativo = true where id = $1', [m.A.cardapio.burger])
      }
    })

    it('SEC-001: nao repete pedido de outra loja (404)', async () => {
      const original = await criar()
      const r = await chamar(m, m.donoB, m.B.loja, 'POST', `/${original.id}/repetir`, {})
      expect(r.status).toBe(404)
    })
  })

  describe('transicao de status em lote (POST /transicao)', () => {
    const prep = async () => {
      const p = await criar()
      await deixarPronto(p.id)
      return p.id
    }
    it('move varios pedidos atomicamente e e idempotente no alvo', async () => {
      const [a, b] = [await prep(), await prep()]
      const r = await chamar(m, m.dono, m.A.loja, 'POST', '/transicao', { pedido_ids: [a, b], para: 'saiu_entrega' })
      expect(r.status, JSON.stringify(r.corpo)).toBe(200)
      expect(r.corpo.resultados.every((x: { mudou: boolean }) => x.mudou)).toBe(true)
      for (const id of [a, b]) expect((await chamar(m, m.dono, m.A.loja, 'GET', `/${id}`)).corpo.status).toBe('saiu_entrega')
      // Repetir o mesmo lote: ja no alvo, no-op (mudou=false), continua 200.
      const r2 = await chamar(m, m.dono, m.A.loja, 'POST', '/transicao', { pedido_ids: [a, b], para: 'saiu_entrega' })
      expect(r2.status).toBe(200)
      expect(r2.corpo.resultados.every((x: { mudou: boolean }) => x.mudou === false)).toBe(true)
    })

    it('transicao invalida em qualquer pedido rejeita o lote inteiro (nada aplicado)', async () => {
      const bom = await prep()
      // Retirada nao tem saiu_entrega: a transicao e invalida.
      const ruim = (await chamar(m, m.dono, m.A.loja, 'POST', '/', corpoPadrao(m.A, { modalidade: 'retirada', endereco_id: undefined, taxa_entrega_centavos: 0 }))).corpo
      const r = await chamar(m, m.dono, m.A.loja, 'POST', '/transicao', { pedido_ids: [bom, ruim.id], para: 'saiu_entrega' })
      expect(r.status).toBe(409)
      expect(r.corpo.error.code).toBe('transicao_invalida')
      // Tudo ou nada: o pedido valido NAO foi movido.
      expect((await chamar(m, m.dono, m.A.loja, 'GET', `/${bom}`)).corpo.status).toBe('pronto')
    })

    it('problema em lote exige motivo (422)', async () => {
      const a = await prep()
      const r = await chamar(m, m.dono, m.A.loja, 'POST', '/transicao', { pedido_ids: [a], para: 'problema' })
      expect(r.status).toBe(422)
      expect(r.corpo.error.code).toBe('motivo_obrigatorio')
    })

    it('SEC-001: lote com pedido de outra loja nao e encontrado (404)', async () => {
      const a = await prep()
      const r = await chamar(m, m.donoB, m.B.loja, 'POST', '/transicao', { pedido_ids: [a], para: 'saiu_entrega' })
      expect(r.status).toBe(404)
    })
  })

  describe('cancelar linha', () => {
    it('recalcula subtotal e total; nao cancela a ultima linha; so em novo/em_preparo', async () => {
      const corpo = corpoPadrao(m.A, {
        itens: [
          { item_id: m.A.cardapio.burger, quantidade: 1, opcoes_ids: [m.A.cardapio.pequena] },
          { item_id: m.A.cardapio.suco, quantidade: 2, opcoes_ids: [] },
        ],
      })
      const p = (await chamar(m, m.dono, m.A.loja, 'POST', '/', corpo)).corpo
      expect(p.subtotal_centavos).toBe(2000 + 1600)
      const suco = p.itens.find((i: { nome_snapshot: string }) => i.nome_snapshot === 'Suco')
      const burger = p.itens.find((i: { nome_snapshot: string }) => i.nome_snapshot === 'Burger')
      const r = await chamar(m, m.dono, m.A.loja, 'POST', `/${p.id}/itens/${suco.id}/cancelar`)
      expect(r.status).toBe(200)
      expect(r.corpo.subtotal_centavos).toBe(2000)
      expect(r.corpo.total_centavos).toBe(2000 + 500)
      expect(r.corpo.itens.find((i: { id: string }) => i.id === suco.id).cancelado).toBe(true)
      const repetido = await chamar(m, m.dono, m.A.loja, 'POST', `/${p.id}/itens/${suco.id}/cancelar`)
      expect(repetido.status).toBe(404)
      const ultima = await chamar(m, m.dono, m.A.loja, 'POST', `/${p.id}/itens/${burger.id}/cancelar`)
      expect(ultima.status).toBe(422)
      expect(ultima.corpo.error.code).toBe('ultima_linha')
      // rollback: o burger segue ativo
      const ainda = (await chamar(m, m.dono, m.A.loja, 'GET', `/${p.id}`)).corpo
      expect(ainda.itens.find((i: { id: string }) => i.id === burger.id).cancelado).toBe(false)
      await deixarPronto(p.id)
      await mover(p.id, 'saiu_entrega')
      const tarde = await chamar(m, m.dono, m.A.loja, 'POST', `/${p.id}/itens/${burger.id}/cancelar`)
      expect(tarde.status).toBe(409)
      expect(tarde.corpo.error.code).toBe('pedido_nao_editavel')
    })
  })

  describe('impressao', () => {
    it('texto e html so do snapshot, sem telefone, no-store, largura 32/48', async () => {
      const p = await criar()
      const t = await chamar(m, m.dono, m.A.loja, 'GET', `/${p.id}/impressao?formato=texto&largura=32`)
      expect(t.status).toBe(200)
      expect(t.headers['cache-control']).toBe('no-store')
      const linhas = (t.corpo.conteudo as string).split('\n')
      expect(linhas.every((l) => l.length <= 32)).toBe(true)
      expect(t.corpo.conteudo).toContain(p.codigo)
      expect(t.corpo.conteudo).toContain('2x Burger')
      expect(t.corpo.conteudo).toContain('TOTAL')
      expect(t.corpo.conteudo).not.toContain(TELEFONE)
      expect(t.corpo.conteudo).not.toContain('1234')
      const h = await chamar(m, m.dono, m.A.loja, 'GET', `/${p.id}/impressao?formato=html`)
      expect(h.corpo.formato).toBe('html')
      expect(h.corpo.conteudo).toContain('<!doctype html>')
      expect(h.corpo.conteudo).toContain('@media print')
      const ev = await poolSuper.query("select 1 from public.eventos where tipo = 'pedido.impresso' and entidade_id = $1", [p.id])
      expect(ev.rowCount).toBeGreaterThanOrEqual(2)
      const ruim = await chamar(m, m.dono, m.A.loja, 'GET', `/${p.id}/impressao?largura=20`)
      expect(ruim.status).toBe(400)
    })
  })

  describe('realtime', () => {
    it('emite pedido.atualizado so com referencia (sem PII) ao criar e ao mover', async () => {
      const cli = await poolSuper.connect()
      const recebidas: string[] = []
      cli.on('notification', (n) => { if (n.payload) recebidas.push(n.payload) })
      await cli.query('LISTEN whaviso_eventos')
      try {
        const p = await criar()
        await mover(p.id, 'em_preparo')
        await new Promise((r) => setTimeout(r, 300))
        const meus = recebidas.map((x) => JSON.parse(x) as { tipo: string; payload: Record<string, string> })
          .filter((e) => e.payload['pedido_id'] === p.id)
        expect(meus.map((e) => e.payload['status'])).toEqual(['novo', 'em_preparo'])
        for (const e of meus) {
          expect(e.tipo).toBe('pedido.atualizado')
          expect(Object.keys(e.payload).sort()).toEqual(['loja_id', 'pedido_id', 'status'])
        }
        const bruto = recebidas.join('')
        expect(bruto).not.toContain(NOME_CLIENTE)
        expect(bruto).not.toContain(LOGRADOURO)
      } finally {
        cli.release()
      }
    })
  })
})
