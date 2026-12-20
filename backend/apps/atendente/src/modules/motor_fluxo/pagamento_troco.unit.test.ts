// cida-r14-001: a forma de pagamento escolhida no chat chega ao pedido, e o dinheiro pergunta o troco.
import { describe, expect, it } from 'vitest'
import { pagamentoNode, lerTroco } from './nodes/pagamento'
import { EFEITO } from './acoes'
import type { EntradaTurno, EstadoFluxo } from './tipos'

const NODE_CTX = { loja_id: 'l1', conversa_id: 'conv1' }

function entrada(evento: EntradaTurno['evento'], estado: Partial<EstadoFluxo> = {}): EntradaTurno {
  const base: EstadoFluxo = {
    etapa: 'pagamento', carrinho: [{ item_id: 'i1', quantidade: 1, opcoes_ids: [] }], apresentados: [],
    categoria_id: null, item_id: null, grupos_pendentes: [], opcoes_grupo: [], opcoes_ids: [], endereco_id: 'end1',
    aguardando: null, agendado_para: null, rua_rascunho: null, bairro_rascunho: null, pagamento: null, pedido_id: null, codigo: null, falhas: 0,
    fluxo_versao_id: null,
  }
  return {
    evento,
    estado: { ...base, ...estado },
    loja: { id: 'l1', nome: 'Loja', modo: 'atendimento', pausada_agora: false },
    cliente: { id: 'cli', nome: null, telefone_hash: 'x'.repeat(64) },
    cardapio: { categorias: [], itensPorCategoria: new Map(), itensPorId: new Map(), gruposPorItem: new Map() },
    ultimoEnderecoId: 'end1', ultimoEnderecoBairro: null, zonasBairros: [], encomenda: null, pedeCidadeOuCep: false,
    pixDisponivel: true, pedidoStatus: null, agora: new Date('2026-06-08T15:00:00Z'),
  }
}

const estadoDoEfeito = (s: Awaited<ReturnType<typeof pagamentoNode.executar>>): EstadoFluxo =>
  (s.efeitos.find((e) => e.tipo === EFEITO.estado)!.dados as unknown as { estado: EstadoFluxo }).estado

describe('pagamento em dinheiro', () => {
  it('o botão Dinheiro pergunta o troco e ainda não cria o pedido', async () => {
    const s = await pagamentoNode.executar(entrada({ tipo: 'botao', texto: null, botaoId: 'pag:dinheiro' }), {}, NODE_CTX)
    expect(s.efeitos.some((e) => e.tipo === EFEITO.criarPedido)).toBe(false)
    expect(JSON.stringify(s.mensagens)).toContain('Troco para quanto')
    expect(estadoDoEfeito(s)).toMatchObject({ etapa: 'pagamento', pagamento: 'dinheiro', aguardando: 'pagamento_troco' })
  })

  it('o valor da nota vai para o estado e o pedido é criado', async () => {
    const s = await pagamentoNode.executar(
      entrada({ tipo: 'texto', texto: 'R$ 50,00', botaoId: null }, { pagamento: 'dinheiro', aguardando: 'pagamento_troco' }), {}, NODE_CTX)
    expect(s.efeitos.some((e) => e.tipo === EFEITO.criarPedido)).toBe(true)
    expect(estadoDoEfeito(s)).toMatchObject({ pagamento: 'dinheiro', troco_para_centavos: 5000, aguardando: null, etapa: 'acompanhar' })
  })

  it('"sem troco" cria o pedido sem valor de troco', async () => {
    const s = await pagamentoNode.executar(
      entrada({ tipo: 'texto', texto: 'sem troco', botaoId: null }, { pagamento: 'dinheiro', aguardando: 'pagamento_troco' }), {}, NODE_CTX)
    expect(s.efeitos.some((e) => e.tipo === EFEITO.criarPedido)).toBe(true)
    expect(estadoDoEfeito(s).troco_para_centavos ?? null).toBeNull()
  })

  it('resposta sem número pergunta de novo e não cria o pedido', async () => {
    const s = await pagamentoNode.executar(
      entrada({ tipo: 'texto', texto: 'talvez', botaoId: null }, { pagamento: 'dinheiro', aguardando: 'pagamento_troco' }), {}, NODE_CTX)
    expect(s.efeitos.some((e) => e.tipo === EFEITO.criarPedido)).toBe(false)
    expect(JSON.stringify(s.mensagens)).toContain('Troco para quanto')
  })

  it('lerTroco entende os formatos comuns', () => {
    expect(lerTroco('50')).toBe(5000)
    expect(lerTroco('100 reais')).toBe(10000)
    expect(lerTroco('R$ 20,50')).toBe(2050)
    expect(lerTroco('não')).toBe(0)
    expect(lerTroco('abc')).toBeNull()
  })
})
