// Regra do modulo salao. Sem acesso HTTP aqui; erros de dominio via shared/http_errors.
// Nenhum dado pessoal vai para log/evento. Dinheiro em centavos; preco vem SO do cardapio.
import { comTransacao, ErroBanco, notificar, type Executor, type Pool } from '@whaviso/shared/db'
import { conflito, naoEncontrado, regraNegocio } from '../../shared/http_errors'
import { exigirLojaNoAr } from '../../shared/loja_no_ar'
import { lerCardapio, montarLinha } from '../../shared/cardapio_montador'
import * as repo from './repo'
import * as escrita from './repo_escrita'
import type {
  ComandaAbrirEntrada, ComandaFecharEntrada, ComandaItemEntrada, ComandaSaida, MesaCriarEntrada,
  MesaAtualizarEntrada, MesaLoteEntrada, MesaSaida,
} from './schemas'

export interface Ator {
  lojaId: string
  userId: string
}

function mapaMesa(l: repo.MesaLinha): MesaSaida {
  return {
    id: l.id,
    nome: l.nome,
    capacidade: l.capacidade,
    ativo: l.ativo,
    comanda_aberta_id: l.comanda_aberta_id,
    comanda_aberta_total_centavos: l.comanda_aberta_total_centavos,
    criado_em: l.criado_em,
  }
}

export function criarServicoSalao(pool: Pool) {
  const evento = (
    exec: Executor,
    a: Ator,
    tipo: string,
    entidade: string,
    entidadeId: string,
    detalhes: Record<string, unknown> = {},
  ) =>
    escrita.registrarEvento(exec, {
      lojaId: a.lojaId, tipo, entidade, entidadeId, detalhes: { user_id: a.userId, ...detalhes },
    })

  async function montarComanda(a: Ator, id: string): Promise<ComandaSaida> {
    const c = await repo.obterComanda(pool, a.lojaId, id)
    if (!c) throw naoEncontrado('Comanda não encontrada')
    const itens = await repo.itensDaComanda(pool, a.lojaId, id)
    return {
      id: c.id,
      mesa_id: c.mesa_id,
      mesa_nome: c.mesa_nome,
      status: c.status,
      total_centavos: c.total_centavos,
      observacoes: c.observacoes,
      aberta_em: c.aberta_em,
      fechada_em: c.fechada_em,
      itens: itens.map((i) => ({
        id: i.id,
        item_id: i.item_id,
        nome_item: i.nome_item,
        opcoes: i.opcoes,
        quantidade: i.quantidade,
        preco_unitario_centavos: i.preco_unitario_centavos,
        total_centavos: i.total_centavos,
        criado_em: i.criado_em,
      })),
    }
  }

  return {
    // ----------------------------------------------------------------- mesas (cadastro)
    async listarMesas(a: Ator) {
      const linhas = await repo.listarMesas(pool, a.lojaId)
      return { itens: linhas.map(mapaMesa) }
    },

    async criarMesa(a: Ator, entrada: MesaCriarEntrada): Promise<MesaSaida> {
      let id: string
      try {
        const r = await escrita.inserirMesa(pool, a.lojaId, {
          nome: entrada.nome, capacidade: entrada.capacidade ?? null,
        })
        id = r.id
      } catch (e) {
        if (e instanceof ErroBanco && e.tipo === 'unique') {
          throw conflito('mesa_nome_em_uso', 'Já existe uma mesa ativa com este nome')
        }
        throw e
      }
      await evento(pool, a, 'salao.mesa_criada', 'mesa', id)
      const m = await repo.obterMesa(pool, a.lojaId, id)
      return mapaMesa(m!)
    },

    /** Cria N mesas numeradas numa transação só: se um nome colidir, nenhuma é criada. */
    async criarMesasEmLote(a: Ator, entrada: MesaLoteEntrada): Promise<{ itens: MesaSaida[] }> {
      const prefixo = entrada.prefixo.trim()
      const existentes = await repo.listarMesas(pool, a.lojaId)
      const re = new RegExp(`^${prefixo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} (\\d+)$`, 'i')
      let ultimo = 0
      for (const m of existentes) {
        const n = re.exec(m.nome)?.[1]
        if (n) ultimo = Math.max(ultimo, Number(n))
      }
      const ids: string[] = []
      try {
        await comTransacao(pool, async (tx) => {
          for (let i = 1; i <= entrada.quantidade; i++) {
            const r = await escrita.inserirMesa(tx, a.lojaId, {
              nome: `${prefixo} ${ultimo + i}`, capacidade: entrada.capacidade ?? null,
            })
            ids.push(r.id)
          }
        })
      } catch (e) {
        if (e instanceof ErroBanco && e.tipo === 'unique') {
          throw conflito('mesa_nome_em_uso', 'Já existe uma mesa ativa com um destes nomes. Mude o prefixo.')
        }
        throw e
      }
      await evento(pool, a, 'salao.mesas_criadas_em_lote', 'mesa', ids[0]!, { quantidade: ids.length })
      const itens: MesaSaida[] = []
      for (const id of ids) {
        const m = await repo.obterMesa(pool, a.lojaId, id)
        if (m) itens.push(mapaMesa(m))
      }
      return { itens }
    },

    async atualizarMesa(a: Ator, id: string, patch: MesaAtualizarEntrada): Promise<MesaSaida> {
      if (!(await repo.mesaBasica(pool, a.lojaId, id))) throw naoEncontrado('Mesa não encontrada')
      try {
        const r = await escrita.atualizarMesa(pool, a.lojaId, id, {
          ...(patch.nome !== undefined ? { nome: patch.nome } : {}),
          ...(patch.capacidade !== undefined ? { capacidade: patch.capacidade } : {}),
          ...(patch.ativo !== undefined ? { ativo: patch.ativo } : {}),
        })
        if (!r) throw naoEncontrado('Mesa não encontrada')
      } catch (e) {
        if (e instanceof ErroBanco && e.tipo === 'unique') {
          throw conflito('mesa_nome_em_uso', 'Já existe uma mesa ativa com este nome')
        }
        throw e
      }
      await evento(pool, a, 'salao.mesa_atualizada', 'mesa', id)
      const m = await repo.obterMesa(pool, a.lojaId, id)
      return mapaMesa(m!)
    },

    // -------------------------------------------------------------- comandas (operacao)
    async detalheComanda(a: Ator, id: string): Promise<ComandaSaida> {
      return montarComanda(a, id)
    },

    async abrirComanda(a: Ator, b: ComandaAbrirEntrada): Promise<ComandaSaida> {
      await exigirLojaNoAr(pool, a.lojaId)
      const mesa = await repo.mesaBasica(pool, a.lojaId, b.mesa_id)
      if (!mesa) throw naoEncontrado('Mesa não encontrada')
      if (!mesa.ativo) throw regraNegocio('mesa_inativa', 'Mesa desativada não pode receber comanda')
      let id: string
      try {
        const r = await escrita.abrirComanda(pool, {
          lojaId: a.lojaId, mesaId: b.mesa_id, userId: a.userId, observacoes: b.observacoes ?? null,
        })
        id = r.id
      } catch (e) {
        if (e instanceof ErroBanco && e.tipo === 'unique') {
          throw conflito('mesa_ocupada', 'Esta mesa já tem uma comanda aberta')
        }
        throw e
      }
      await evento(pool, a, 'salao.comanda_aberta', 'comanda', id, { mesa_id: b.mesa_id })
      return montarComanda(a, id)
    },

    async lancarItem(a: Ator, comandaId: string, b: ComandaItemEntrada): Promise<ComandaSaida> {
      const item = await repo.itemDoCardapio(pool, a.lojaId, b.item_id)
      if (!item) throw naoEncontrado('Item não encontrado')
      if (!item.ativo) throw regraNegocio('item_inativo', 'Item desativado não pode ser lançado')
      // Item esgotado nao e lancado (historia 07, regra 3): por horario (esgotado_ate no futuro) ou
      // por contador de estoque zerado (historia 03). Contagem ilimitada/sem controle nao esgota.
      const agora = new Date()
      const esgotadoPorHorario = item.esgotado_ate != null && item.esgotado_ate.getTime() > agora.getTime()
      const esgotadoPorSaldo = item.controla_estoque && item.quantidade_disponivel != null && item.quantidade_disponivel <= 0
      if (esgotadoPorHorario || esgotadoPorSaldo) {
        throw regraNegocio('item_esgotado', 'Item esgotado não pode ser lançado')
      }
      // Mesmas regras do pedido de delivery: dia/horário do item e da categoria, grupos de opções
      // obrigatórios, máximo por grupo. O preço das opções entra no preço unitário da linha.
      const cardapio = await lerCardapio(pool, a.lojaId, [item.id])
      // Comanda do salão é consumo na hora: item só por encomenda não entra.
      if (cardapio.itens.get(item.id)?.so_encomenda) {
        throw regraNegocio('item_so_encomenda', `${item.nome} só sai por encomenda e não pode ser lançado na comanda.`)
      }
      const linha = montarLinha(cardapio, { item_id: item.id, quantidade: b.quantidade, opcoes_ids: b.opcoes_ids }, agora)
      const opcoes = linha.opcoes.map((o) => ({
        opcao_id: o.opcao_id, grupo: o.grupo_nome_snapshot, nome: o.nome_snapshot, preco_centavos: o.preco_centavos,
      }))
      const unitario = item.preco_centavos + opcoes.reduce((s, o) => s + o.preco_centavos, 0)
      await comTransacao(pool, async (tx) => {
        const atual = await escrita.travarComanda(tx, a.lojaId, comandaId)
        if (!atual) throw naoEncontrado('Comanda não encontrada')
        if (atual.status !== 'aberta') throw conflito('comanda_fechada', 'Comanda já fechada')
        const estoque = await repo.saldoDoItem(tx, a.lojaId, item.id)
        if (estoque && b.quantidade > estoque.saldo - estoque.emComandas) {
          const reservado = estoque.emComandas > 0 ? `, ${estoque.emComandas} já em comandas abertas` : ''
          throw conflito(
            'estoque_insuficiente',
            `Estoque insuficiente de ${item.nome}: há ${estoque.saldo}${reservado}. Ajuste a quantidade ou o estoque do item no Cardápio.`,
          )
        }
        const { id } = await escrita.inserirItem(tx, {
          lojaId: a.lojaId, comandaId, itemId: item.id, nomeItem: item.nome,
          quantidade: b.quantidade, precoUnitarioCentavos: unitario, opcoes,
        })
        await escrita.recalcularTotal(tx, a.lojaId, comandaId)
        await evento(tx, a, 'salao.item_lancado', 'comanda', comandaId, {
          comanda_item_id: id, item_id: item.id, quantidade: b.quantidade,
        })
      })
      return montarComanda(a, comandaId)
    },

    async fecharComanda(a: Ator, comandaId: string, b: ComandaFecharEntrada): Promise<ComandaSaida> {
      const fechar = () => comTransacao(pool, async (tx) => {
        const atual = await escrita.travarComanda(tx, a.lojaId, comandaId)
        if (!atual) throw naoEncontrado('Comanda não encontrada')
        if (atual.status !== 'aberta') throw conflito('comanda_fechada', 'Comanda já fechada')
        // O recebimento da comanda entra no caixa aberto (historia 07, regra 6): exige um caixa
        // aberto. Trava o caixa aqui para serializar com o fechamento do caixa.
        const caixa = await escrita.caixaAbertoId(tx, a.lojaId)
        if (!caixa) throw conflito('caixa_fechado', 'Abra um caixa antes de fechar a comanda')
        // Fecha (dispara a baixa de estoque de item e insumo na mesma transacao, via trigger 0080).
        const r = await escrita.fecharComanda(tx, a.lojaId, comandaId)
        if (!r) throw conflito('comanda_fechada', 'Comanda já fechada')
        // Lanca o recebimento no caixa, idempotente por comanda (reprocessar o fechamento nao duplica).
        const lancado = await escrita.lancarVendaNoCaixa(tx, {
          lojaId: a.lojaId, caixaId: caixa.id, formaPagamento: b.forma_pagamento,
          valor: r.total_centavos, userId: a.userId, chave: `comanda:${comandaId}`,
        })
        await evento(tx, a, 'salao.comanda_fechada', 'comanda', comandaId, {
          caixa_id: caixa.id, forma_pagamento: b.forma_pagamento, lancado_no_caixa: lancado,
        })
        // Avisa a tela do Caixa (sai no COMMIT): o esperado muda sem recarregar. Só referência, sem PII.
        await notificar(tx, {
          tipo: 'caixa.atualizado',
          loja_id: a.lojaId,
          payload: { caixa_id: caixa.id, loja_id: a.lojaId },
        })
      })
      try {
        await fechar()
      } catch (e) {
        // A baixa no banco recusa o fechamento sem saldo: a loja precisa saber o item e o que fazer.
        if ((e as { code?: string }).code !== 'WHV01') throw e
        const faltas = await repo.faltasDaComanda(pool, a.lojaId, comandaId)
        const lista = faltas.map((f) => `${f.nome} (comanda: ${f.quantidade}, estoque: ${f.saldo})`).join(', ')
        throw conflito(
          'estoque_insuficiente',
          `Falta estoque para fechar a comanda${lista ? `: ${lista}` : ''}. Ajuste o estoque do item no Cardápio e feche de novo.`,
        )
      }
      return montarComanda(a, comandaId)
    },
  }
}

export type ServicoSalao = ReturnType<typeof criarServicoSalao>
