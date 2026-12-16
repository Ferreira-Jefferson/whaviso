// Sem chave Pix ativa (nunca cadastrada ou removida pelo dono), o atendente não oferece o botão Pix
// e não aceita um clique antigo nele. Com chave, o Pix continua na lista.
import { describe, expect, it } from 'vitest'
import { promptPagamento } from './comum'
import { pagamentoNode } from './nodes/pagamento'
import { EFEITO } from './acoes'
import type { EntradaTurno, EstadoFluxo } from './tipos'

const NODE_CTX = { loja_id: 'l1', conversa_id: 'conv1' }

function entrada(botaoId: string, pixDisponivel: boolean): EntradaTurno {
  const estado: EstadoFluxo = {
    etapa: 'pagamento', carrinho: [{ item_id: 'i1', quantidade: 1, opcoes_ids: [] }], apresentados: [],
    categoria_id: null, item_id: null, grupos_pendentes: [], opcoes_grupo: [], opcoes_ids: [], endereco_id: 'end1',
    aguardando: null, agendado_para: null, rua_rascunho: null, bairro_rascunho: null, pagamento: null, pedido_id: null, codigo: null, falhas: 0,
    fluxo_versao_id: null,
  }
  return {
    evento: { tipo: 'botao', texto: null, botaoId },
    estado,
    loja: { id: 'l1', nome: 'Loja', modo: 'atendimento', pausada_agora: false },
    cliente: { id: 'cli', nome: null, telefone_hash: 'x'.repeat(64) },
    cardapio: { categorias: [], itensPorCategoria: new Map(), itensPorId: new Map(), gruposPorItem: new Map() },
    ultimoEnderecoId: 'end1',
    ultimoEnderecoBairro: null,
    zonasBairros: [],
    encomenda: null,
    pedeCidadeOuCep: false,
    pixDisponivel,
    pedidoStatus: null,
    agora: new Date('2026-06-08T15:00:00Z'),
  }
}

const idsDosBotoes = (m: ReturnType<typeof promptPagamento>): string[] =>
  JSON.stringify(m).match(/pag:[a-z]+/g) ?? []

describe('pagamento sem chave Pix', () => {
  it('com chave, o prompt oferece Pix, dinheiro e cartão', () => {
    expect(idsDosBotoes(promptPagamento(true))).toEqual(['pag:pix', 'pag:dinheiro', 'pag:cartao'])
  })

  it('sem chave, o prompt oferece só dinheiro e cartão', () => {
    expect(idsDosBotoes(promptPagamento(false))).toEqual(['pag:dinheiro', 'pag:cartao'])
  })

  it('clique antigo em Pix sem chave: não cria pedido e reapresenta sem Pix', async () => {
    const saida = await pagamentoNode.executar(entrada('pag:pix', false), {}, NODE_CTX)
    expect(saida.efeitos.some((e) => e.tipo === EFEITO.criarPedido || e.tipo === EFEITO.cobrancaPix)).toBe(false)
    expect(idsDosBotoes(saida.mensagens[0]!)).not.toContain('pag:pix')
  })

  it('com chave, Pix cria o pedido e a cobrança', async () => {
    const saida = await pagamentoNode.executar(entrada('pag:pix', true), {}, NODE_CTX)
    expect(saida.efeitos.some((e) => e.tipo === EFEITO.cobrancaPix)).toBe(true)
  })

  it('sem chave, dinheiro segue normal', async () => {
    const saida = await pagamentoNode.executar(entrada('pag:dinheiro', false), {}, NODE_CTX)
    expect(saida.efeitos.some((e) => e.tipo === EFEITO.criarPedido)).toBe(true)
  })
})
