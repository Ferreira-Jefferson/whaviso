// Passos de lista com texto livre: o casador único (@whaviso/shared/texto) decide, sem LLM.
// O que não casa repete a pergunta com as opções. Sem banco.
import { describe, expect, it } from 'vitest'
import { EFEITO } from './acoes'
import { escolherNoTurno, passoDeLista } from './opcoes'
import { confirmarNode } from './nodes/confirmar'
import { enderecoNode } from './nodes/endereco'
import { montarPedidoNode } from './nodes/montar_pedido'
import { pagamentoNode } from './nodes/pagamento'
import { pedirCategoriaNode } from './nodes/pedir_categoria'
import { elegivelParaHarness } from './texto_livre'
import type { EntradaTurno, EstadoFluxo, GrupoCtx, ItemCtx } from './tipos'

const CTX = { loja_id: 'l1', conversa_id: 'c1' }
const MARMITA: ItemCtx = { id: 'i1', categoria_id: 'c1', nome: 'Marmita', preco_centavos: 2500 }
const SUCO: ItemCtx = { id: 'i2', categoria_id: 'c1', nome: 'Suco de laranja', preco_centavos: 800 }
const GRUPO: GrupoCtx = {
  id: 'g1', nome: 'Tamanho', obrigatorio: true, min_escolhas: 1, max_escolhas: 1, aplica_a_opcao_id: null, ordem: 0,
  opcoes: [
    { id: 'op_p', grupo_id: 'g1', nome: 'Pequena', preco_centavos: 0 },
    { id: 'op_g', grupo_id: 'g1', nome: 'Grande', preco_centavos: 500 },
  ],
}

function entrada(texto: string, estado: Partial<EstadoFluxo>, extra: Partial<EntradaTurno> = {}): EntradaTurno {
  return {
    evento: { tipo: 'texto', texto, botaoId: null },
    estado: {
      etapa: 'pagamento', carrinho: [{ item_id: 'i1', quantidade: 1, opcoes_ids: [] }], apresentados: [], categoria_id: 'c1',
      item_id: null, grupos_pendentes: [], opcoes_grupo: [], opcoes_ids: [], endereco_id: null, aguardando: null, agendado_para: null,
      rua_rascunho: null, bairro_rascunho: null, pagamento: null, pedido_id: null, codigo: null, falhas: 0, fluxo_versao_id: null, ...estado,
    },
    loja: { id: 'l1', nome: 'Loja', modo: 'atendimento', pausada_agora: false },
    cliente: { id: 'cli', nome: null, telefone_hash: 'x'.repeat(64) },
    cardapio: {
      categorias: [{ id: 'c1', nome: 'Lanches' }, { id: 'c2', nome: 'Bebidas' }],
      itensPorCategoria: new Map([['c1', [MARMITA, SUCO]]]),
      itensPorId: new Map([[MARMITA.id, MARMITA], [SUCO.id, SUCO]]),
      gruposPorItem: new Map([['i1', [GRUPO]]]),
    },
    ultimoEnderecoId: 'end1',
    ultimoEnderecoBairro: 'Limão',
    zonasBairros: ['Limão', 'Pirituba'],
    encomenda: null,
    pedeCidadeOuCep: false,
    pixDisponivel: true,
    pedidoStatus: null,
    agora: new Date('2026-06-15T15:00:00Z'),
    ...extra,
  }
}

describe('pagamento em texto', () => {
  it.each([
    ['pix', 'pix'],
    ['Dinheiro', 'dinheiro'],
    ['no cartão', 'cartao'],
    ['crédito', 'cartao'],
  ])('"%s" escolhe %s', async (t, metodo) => {
    const s = await pagamentoNode.executar(entrada(t, {}), {}, CTX)
    const estado = s.efeitos.find((e) => e.tipo === EFEITO.estado) as unknown as { estado?: { pagamento?: string } } | undefined
    expect(JSON.stringify(estado)).toContain(metodo)
  })
  it('não entendido repete a pergunta com os botões', async () => {
    const s = await pagamentoNode.executar(entrada('qual o prazo?', {}), {}, CTX)
    expect(s.proximo).toBe('pagamento')
    expect(s.efeitos.some((e) => e.tipo === EFEITO.criarPedido)).toBe(false)
  })
  it('"não quero pix" não escolhe nada', async () => {
    const s = await pagamentoNode.executar(entrada('não quero pix', {}), {}, CTX)
    expect(s.efeitos.some((e) => e.tipo === EFEITO.criarPedido)).toBe(false)
  })
  it('Pix sem chave ativa não é aceito por texto', async () => {
    const s = await pagamentoNode.executar(entrada('pix', {}, { pixDisponivel: false }), {}, CTX)
    expect(s.efeitos.some((e) => e.tipo === EFEITO.criarPedido)).toBe(false)
  })
})

describe('endereço em texto', () => {
  it('bairro por nome sem acento', async () => {
    const e = entrada('limao', { etapa: 'endereco', aguardando: 'endereco_bairro', apresentados: ['Limão', 'Pirituba'] })
    const s = await enderecoNode.executar(e, {}, CTX)
    expect((s.mensagens[0] as { texto: string }).texto).toContain('Limão')
    expect(s.proximo).toBe('endereco')
  })
  it('"o mesmo" usa o último endereço', async () => {
    const s = await enderecoNode.executar(entrada('o mesmo', { etapa: 'endereco' }), {}, CTX)
    expect(s.proximo).toBe('pagamento')
  })
  it('"outro endereço" abre o cadastro novo', async () => {
    const s = await enderecoNode.executar(entrada('outro endereço', { etapa: 'endereco' }), {}, CTX)
    expect(s.proximo).toBe('endereco')
    expect((s.mensagens[0] as { texto: string }).texto).toContain('bairro')
  })
})

describe('categoria, item e opção em texto', () => {
  it('categoria por nome', async () => {
    const e = entrada('bebidas', { etapa: 'pedir_categoria', apresentados: ['c1', 'c2'] })
    const s = await pedirCategoriaNode.executar(e, {}, CTX)
    expect(s.proximo === 'montar_pedido' || s.proximo === 'pedir_categoria').toBe(true)
  })
  it('item por nome e por plural', async () => {
    const base = { etapa: 'montar_pedido', apresentados: ['i1', 'i2'] }
    const s = await montarPedidoNode.executar(entrada('suco de laranja', base), {}, CTX)
    expect(JSON.stringify(s.efeitos)).toContain('i2')
    const s2 = await montarPedidoNode.executar(entrada('marmitas', base), {}, CTX)
    expect(JSON.stringify(s2.efeitos)).toContain('i1')
  })
  it('opção de grupo por nome', async () => {
    const e = entrada('a grande', { etapa: 'montar_pedido', item_id: 'i1', grupos_pendentes: ['g1'], apresentados: ['op_p', 'op_g'] })
    const s = await montarPedidoNode.executar(e, {}, CTX)
    expect(JSON.stringify(s.efeitos)).toContain('op_g')
  })
})

describe('tipo do pedido em texto', () => {
  it('"para agora" e "encomenda"', async () => {
    const base = { etapa: 'confirmar', aguardando: 'encomenda_tipo' as const }
    const agora = await confirmarNode.executar(entrada('pra agora', base), {}, CTX)
    expect(agora.proximo).toBe('endereco')
    const enc = await confirmarNode.executar(entrada('quero encomendar? é encomenda', base), {}, CTX)
    expect(enc.proximo).toBe('confirmar')
    expect((enc.mensagens[0] as { texto: string }).texto).toContain('Para qual dia')
  })
})

describe('gate da LLM de opção', () => {
  it('passoDeLista expõe as opções e o tipo de cada passo', () => {
    expect(passoDeLista(entrada('x', { etapa: 'pagamento' }))?.tipo).toBe('pagamento')
    expect(passoDeLista(entrada('x', { etapa: 'endereco' }))?.tipo).toBe('botao')
    expect(passoDeLista(entrada('x', { etapa: 'endereco', aguardando: 'endereco_rua' }))).toBeNull()
    expect(passoDeLista(entrada('x', { etapa: 'acompanhar' }))).toBeNull()
  })
  it('texto que casa resolve sem LLM; o que não casa fica para a LLM', () => {
    expect(escolherNoTurno(entrada('cartão', { etapa: 'pagamento' }))).toBe('pag:cartao')
    expect(escolherNoTurno(entrada('quero pagar quando chegar', { etapa: 'pagamento' }))).toBeNull()
  })
  it('"quero 2 marmitas" não casa o item e continua elegível ao harness', () => {
    const e = entrada('quero 2 marmitas', { etapa: 'montar_pedido', apresentados: ['i1', 'i2'] })
    expect(escolherNoTurno(e)).toBeNull()
    expect(elegivelParaHarness(montarPedidoNode, e)).toBe(true)
  })
})
