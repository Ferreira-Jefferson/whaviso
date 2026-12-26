// Cida r4 (P3): "Novo pedido" abre em Entrega quando a loja entrega (ou na última escolha),
// e o aviso de troco menor que o total aparece ao digitar.
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/shared/supabase', () => ({
  getSession: async () => ({ access_token: 'tok-1', user: { id: 'user-1' } }),
  onAuthStateChange: () => () => undefined,
  getAccessToken: async () => 'tok-1',
  renovarSessao: async () => 'tok-2',
  signOut: vi.fn(async () => undefined),
}))

import { AuthProvider } from '@/shared/auth'
import { TenantProvider } from '@/shared/tenant'
import { ToastProvider } from '@/shared/ui'
import { criarQueryClient } from '@/app/query_client'
import { PedidoNovoDialog } from './PedidoNovoDialog'

const L1 = '11111111-1111-4111-8111-111111111111'
const U = (n: number) => `00000000-0000-4000-8000-00000000000${n}`
const LOJAS = [{ id: L1, nome: 'Marmitaria da Cida', logo_url: null, cores: { primaria: '#b4532a' } }]
const json = (o: unknown) => new Response(JSON.stringify(o), { status: 200 })
const AGORA = '2026-12-15T12:00:00.000Z'

const ZONA = {
  id: U(5), nome: 'Centro', tipo: 'bairro', bairro: 'Centro', area: null, taxa_cliente_centavos: 500, valor_motoboy_centavos: 300,
  pedido_minimo_centavos: null, frete_gratis_acima_centavos: null, ativo: true, pedidos_em_aberto: 0, criado_em: AGORA, atualizado_em: AGORA,
}
const CARDAPIO = {
  gerado_em: AGORA,
  categorias: [
    {
      id: U(1), nome: 'Marmitas', descricao: null, programacao: null, ativo: true, ordem: 1, grupos: [], disponivel_agora: true,
      itens: [
        {
          id: U(2), categoria_id: U(1), nome: 'Marmita', descricao: null, preco_centavos: 2200, imagem_url: null, sugerivel: false, so_encomenda: false,
          programacao: null, ativo: true, esgotado_ate: null, ordem: 1, disponivel: true, excecoes: [], pedivel: true, grupos: [],
        },
      ],
    },
  ],
}

describe('PedidoNovoDialog', () => {
  let zonas: unknown[] = []
  let resolucao: unknown = { fora_da_area: true }
  let corposResolver: unknown[] = []
  let cardapio: unknown = CARDAPIO
  let buscaTelefone: (() => Response) | null = null
  let chamadas: string[] = []
  let enderecosDoCliente: unknown[] = []
  let ultimaForma: string | null = null

  beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.removeAttribute('open')
    }
  })

  beforeEach(() => {
    localStorage.clear()
    zonas = [ZONA]
    resolucao = { fora_da_area: true }
    corposResolver = []
    cardapio = CARDAPIO
    buscaTelefone = null
    chamadas = []
    enderecosDoCliente = []
    ultimaForma = null
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/v1/zonas/resolver')) {
          corposResolver.push(JSON.parse(String(init?.body ?? '{}')))
          return json(resolucao)
        }
        if (url.endsWith('/v1/lojas')) return json(LOJAS)
        if (url.endsWith('/v1/clientes/buscar')) {
          chamadas.push(`POST ${url} ${String(init?.body)}`)
          return buscaTelefone ? buscaTelefone() : json({ itens: [{ id: U(3), nome: 'Ana', telefone: '+5511987651234', telefone_mascarado: '(11) *****-1234', pedidos_total: 1, ultima_atividade: AGORA, suspeito: false, suspeito_motivo: null, suspeito_em: null }], proximoCursor: null })
        }
        if (url.includes('/v1/clientes?')) {
          chamadas.push(`GET ${url}`)
          return json({ itens: [{ id: U(3), nome: 'Ana', telefone: '+5511987651234', telefone_mascarado: '(11) *****-1234', pedidos_total: 1, ultima_atividade: AGORA, suspeito: false, suspeito_motivo: null, suspeito_em: null }], proximoCursor: null })
        }
        if (url.endsWith(`/v1/clientes/${U(3)}`)) {
          return json({ id: U(3), nome: 'Ana', telefone: null, telefone_mascarado: null, documento_resumo: null, criado_em: AGORA, suspeito: false, suspeito_motivo: null, suspeito_em: null, enderecos: [], resumo_pedidos: { total: 1, ultimo_pedido_em: AGORA, total_gasto_centavos: 0, fiado_em_aberto_centavos: 0, ultima_forma_pagamento: ultimaForma } })
        }
        if (url.includes('/enderecos')) return json({ itens: enderecosDoCliente })
        if (url.endsWith('/v1/cardapio')) return json(cardapio)
        if (url.endsWith('/v1/zonas')) return json({ itens: zonas })
        if (url.includes('/disponibilidade/agendamento')) return json({ antecedencia_min_horas: 0, sinal_percentual: 0 })
        return new Response('{}', { status: 404 })
      }),
    )
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    document.documentElement.removeAttribute('style')
  })

  async function abrirNoFormulario() {
    render(
      <QueryClientProvider client={criarQueryClient()}>
        <AuthProvider>
          <ToastProvider>
            <TenantProvider>
              <PedidoNovoDialog aberto aoFechar={() => undefined} />
            </TenantProvider>
          </ToastProvider>
        </AuthProvider>
      </QueryClientProvider>,
    )
    fireEvent.change(await screen.findByPlaceholderText(/Ex\.: Maria/, {}, ESPERA), { target: { value: 'Ana' } })
    fireEvent.click(await screen.findByRole('button', { name: /Ana/ }, ESPERA))
    await screen.findByRole('radiogroup', { name: 'Entrega ou retirada' }, ESPERA)
  }

  const marcado = (nome: string) => screen.getByRole('radio', { name: nome }).getAttribute('aria-checked')

  // Na suíte cheia, a busca do cliente (com atraso) e a primeira renderização passam de 1 s; o padrão do findBy é 1 s.
  const ESPERA = { timeout: 10_000 }

  async function abrirBusca() {
    render(
      <QueryClientProvider client={criarQueryClient()}>
        <AuthProvider>
          <ToastProvider>
            <TenantProvider>
              <PedidoNovoDialog aberto aoFechar={() => undefined} />
            </TenantProvider>
          </ToastProvider>
        </AuthProvider>
      </QueryClientProvider>,
    )
    return screen.findByPlaceholderText(/Ex\.: Maria/, {}, ESPERA)
  }

  it('busca por telefone completo usa POST e nunca põe o número na URL (kenji-r16-001)', async () => {
    fireEvent.change(await abrirBusca(), { target: { value: '(11) 98765-1234' } })
    const ana = await screen.findByRole('button', { name: /Ana/ }, ESPERA)
    expect(ana.textContent).toContain('+55 (11) 98765-1234')
    expect(chamadas.some((c) => c.startsWith('POST') && c.includes('"telefone":"(11) 98765-1234"'))).toBe(true)
    expect(chamadas.some((c) => c.startsWith('GET'))).toBe(false)
  })

  it('telefone incompleto avisa que falta número, sem consultar a api (kenji-r16-001)', async () => {
    fireEvent.change(await abrirBusca(), { target: { value: '11 99999' } })
    await screen.findByText(/número completo com DDD/, {}, ESPERA)
    expect(chamadas).toEqual([])
  })

  it('falha na busca mostra mensagem em vez de lista vazia muda (kenji-r16-001)', async () => {
    buscaTelefone = () => new Response(JSON.stringify({ error: { code: 'telefone_invalido', message: 'x' } }), { status: 422 })
    fireEvent.change(await abrirBusca(), { target: { value: '11987651234' } })
    await screen.findByText(/Não foi possível buscar o cliente/, {}, ESPERA)
    expect(screen.queryByText(/Nenhum cliente encontrado/)).toBeNull()
  })

  it('abre em Entrega quando a loja tem zona de entrega', async () => {
    await abrirNoFormulario()
    await waitFor(() => expect(marcado('Entrega')).toBe('true'))
    // Só a taxa do endereço: a lista de todas as taxas não ajuda quem lança um pedido.
    expect(screen.getByLabelText('Taxa de entrega')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /[Vv]er (bairros e )?taxas/ })).toBeNull()
  })

  it('abre em Retirada quando a loja não tem zona de entrega', async () => {
    zonas = []
    await abrirNoFormulario()
    await new Promise((r) => setTimeout(r, 100))
    expect(marcado('Retirada')).toBe('true')
  })

  it('"Lançar pedido" fica num rodapé fixo, sempre à vista no celular (cida-r2)', async () => {
    await abrirNoFormulario()
    const rodape = screen.getByTestId('rodape-lancar')
    expect(rodape.className).toContain('sticky')
    expect(rodape.className).toContain('-bottom-6')
    expect(rodape.contains(screen.getByRole('button', { name: 'Lançar pedido' }))).toBe(true)
    expect(rodape.textContent).toContain('Total:')
  })

  it('item que não dá para vender agora só não aparece: nem na lista, nem em aviso', async () => {
    const base = CARDAPIO.categorias[0]!.itens[0]!
    const grupo = { id: U(7), nome: 'Molho', tipo: 'adicional', obrigatorio: true, min_escolhas: 1, max_escolhas: 1, aplica_a_opcao_id: null, ordem: 1, origem: 'item', opcoes: [] }
    cardapio = {
      ...CARDAPIO,
      categorias: [
        {
          ...CARDAPIO.categorias[0]!,
          itens: [
            base,
            { ...base, id: U(8), nome: 'Pizza', pedivel: false, grupos: [grupo] },
            { ...base, id: U(9), nome: 'Suco', pedivel: false, ativo: true, disponivel: false, esgotado_ate: '2026-12-16T02:00:00.000Z' },
          ],
        },
      ],
    }
    await abrirNoFormulario()
    await screen.findByRole('button', { name: /^Adicionar Marmita/ }, ESPERA)
    expect(screen.queryByText(/Pizza/)).toBeNull()
    expect(screen.queryByText(/Suco/)).toBeNull()
    expect(screen.queryByText(/não dá para vender/)).toBeNull()
  })

  it('lembra a última escolha da dona', async () => {
    localStorage.setItem('whaviso:pedido-manual:modalidade', 'retirada')
    await abrirNoFormulario()
    await new Promise((r) => setTimeout(r, 100))
    expect(marcado('Retirada')).toBe('true')
    fireEvent.click(screen.getByRole('radio', { name: 'Entrega' }))
    expect(localStorage.getItem('whaviso:pedido-manual:modalidade')).toBe('entrega')
  })

  it('avisa ao digitar um troco menor que o total', async () => {
    zonas = []
    await abrirNoFormulario()
    fireEvent.click(await screen.findByRole('button', { name: /^Adicionar Marmita/ }, ESPERA))
    const troco = await screen.findByLabelText('Troco para')
    fireEvent.change(troco, { target: { value: '10' } })
    expect(await screen.findByText(/O troco é para menos que o total do pedido/)).toBeTruthy()
    fireEvent.change(troco, { target: { value: '50' } })
    await waitFor(() => expect(screen.queryByText(/O troco é para menos que o total/)).toBeNull())
  })

  it('encomenda com sinal: diz "Falta receber" e pergunta a forma do sinal (patricia-l8)', async () => {
    zonas = []
    await abrirNoFormulario()
    fireEvent.click(await screen.findByRole('button', { name: /^Adicionar Marmita/ }, ESPERA))
    fireEvent.click(screen.getByLabelText(/É uma encomenda/))
    fireEvent.change(await screen.findByLabelText('Sinal recebido'), { target: { value: '10' } })
    expect(await screen.findByText(/Falta receber: R\$ 12,00/)).toBeTruthy()
    expect(screen.queryByText(/Saldo na entrega/)).toBeNull()
    expect((screen.getByLabelText('Forma do sinal') as HTMLSelectElement).value).toBe('dinheiro')
  })

  it('item só por encomenda abre direto como encomenda e pede a data (patricia-l9)', async () => {
    const base = CARDAPIO.categorias[0]!.itens[0]!
    cardapio = {
      ...CARDAPIO,
      categorias: [{ ...CARDAPIO.categorias[0]!, itens: [base, { ...base, id: U(8), nome: 'Bolo de festa', so_encomenda: true }] }],
    }
    zonas = []
    await abrirNoFormulario()
    await screen.findByRole('button', { name: /^Adicionar Bolo de festa/ }, ESPERA)
    const encomenda = screen.getByLabelText(/É uma encomenda/) as HTMLInputElement
    fireEvent.click(screen.getByRole('button', { name: /^Adicionar Marmita/ }))
    expect(encomenda.checked).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: /^Adicionar Bolo de festa/ }))
    await waitFor(() => expect(encomenda.checked).toBe(true))
    expect(encomenda.disabled).toBe(true)
    expect(screen.getByText(/Bolo de festa só sai por encomenda/)).toBeTruthy()
    expect(screen.getByText('Dia')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Lançar pedido' }))
    expect(await screen.findByText('Informe o dia e a hora da encomenda.')).toBeTruthy()
  })

  describe('itens: busca, escolhas no cartão e repetir a anterior', () => {
    const op = (n: number, grupo: string, nome: string, preco = 0) => ({ id: U(n).replace(/^0/, 'a'), grupo_id: grupo, nome, preco_centavos: preco, padrao: false, ativo: true, esgotado_ate: null, ordem: n, disponivel: true })
    const gr = (n: number, nome: string, tipo: string, min: number, max: number | null, ops: Array<[number, string, number?]>) => {
      const id = U(n).replace(/^0/, 'b')
      return { id, nome, tipo, obrigatorio: min > 0, min_escolhas: min, max_escolhas: max, aplica_a_opcao_id: null, ordem: n, origem: 'item', opcoes: ops.map(([k, o, v]) => op(k, id, o, v)) }
    }
    const pedido = () => within(screen.getByRole('region', { name: 'Itens lançados' }))
    const botao = (name: string | RegExp) => pedido().getByRole('button', { name })
    const tocar = (name: string | RegExp) => fireEvent.click(botao(name))
    const buscar = (texto: string) => fireEvent.change(screen.getByRole('searchbox', { name: 'Escreva o que o cliente pediu' }), { target: { value: texto } })

    beforeEach(async () => {
      zonas = []
      cardapio = {
        ...CARDAPIO,
        categorias: [{
          ...CARDAPIO.categorias[0]!,
          itens: [{
            ...CARDAPIO.categorias[0]!.itens[0]!, nome: 'Marmita especial', preco_centavos: 0,
            grupos: [
              gr(1, 'Tamanho', 'tamanho', 1, 1, [[1, 'P', 2200], [2, 'M', 2400]]),
              gr(2, 'Mistura', 'customizado', 1, 1, [[3, 'Parmegiana de frango'], [4, 'Bife acebolado']]),
              gr(3, 'Guarnições (até 2)', 'customizado', 0, 2, [[5, 'Farofa'], [6, 'Batata frita'], [7, 'Polenta']]),
              gr(4, 'Adicionais', 'adicional', 0, null, [[8, 'Ovo frito', 300]]),
            ],
          }],
        }],
      }
      await abrirNoFormulario()
      await screen.findByRole('button', { name: /^Adicionar Marmita especial P/ }, ESPERA)
      buscar('parmegiana')
      fireEvent.click(await screen.findByRole('button', { name: /^Adicionar Parmegiana de frango P/ }))
    })

    it('guarnição recolhe ao completar, a terceira entra com aviso e o pedido vai com as escolhas', async () => {
      tocar('Farofa')
      expect(botao('Polenta')).toBeTruthy()
      tocar('Batata frita')
      expect(pedido().queryByRole('button', { name: 'Polenta' })).toBeNull()
      tocar(/^Trocar ou pôr mais/)
      tocar('Polenta')
      expect(pedido().getByText('3, 1 a mais')).toBeTruthy()
      tocar('Concluir')
      expect(pedido().getByText('Farofa, Batata frita, Polenta')).toBeTruthy()

      vi.mocked(fetch).mockClear()
      fireEvent.click(screen.getByRole('button', { name: 'Lançar pedido' }))
      await waitFor(() => expect(vi.mocked(fetch).mock.calls.some(([url]) => String(url).endsWith('/v1/pedidos'))).toBe(true))
      const chamada = vi.mocked(fetch).mock.calls.find(([url]) => String(url).endsWith('/v1/pedidos'))
      const corpo = JSON.parse(String(chamada?.[1]?.body)) as { itens: Array<{ opcoes_ids: string[]; quantidade: number }> }
      expect(corpo.itens).toHaveLength(1)
      expect(corpo.itens[0]?.opcoes_ids).toHaveLength(5)
    })

    it('observação só abre no toque, Enter termina e o texto fica no botão', () => {
      expect(screen.queryByLabelText('Observação do item')).toBeNull()
      tocar('+ Observação')
      const campo = screen.getByLabelText('Observação do item')
      fireEvent.change(campo, { target: { value: 'sem feijão' } })
      fireEvent.keyDown(campo, { key: 'Enter' })
      expect(screen.queryByLabelText('Observação do item')).toBeNull()
      expect(botao('Mudar observação: sem feijão')).toBeTruthy()
    })

    it('segunda unidade: a voltinha do adicional só aparece com Adicionais aberto e repete só aquela parte', () => {
      tocar('Farofa')
      tocar('+ Adicionais')
      tocar(/^Ovo frito/)
      fireEvent.click(screen.getByRole('button', { name: /^Adicionar Parmegiana de frango M/ }))
      expect(botao('Tudo igual à anterior')).toBeTruthy()
      expect(botao('Repetir Guarnições: Farofa')).toBeTruthy()
      expect(pedido().queryByRole('button', { name: /^Repetir Adicionais/ })).toBeNull()
      tocar('+ Adicionais')
      tocar('Repetir Adicionais: Ovo frito')
      expect(pedido().queryByRole('button', { name: 'Tudo igual à anterior' })).toBeNull()
      expect(botao('Repetir Guarnições: Farofa')).toBeTruthy()
      expect(pedido().getByText('R$ 27,00')).toBeTruthy()
      tocar('Concluir')
      fireEvent.click(pedido().getAllByRole('button', { name: 'Editar Parmegiana de frango' })[0]!)
      expect(pedido().queryByRole('button', { name: /^Repetir/ })).toBeNull()
    })

    it('falta escolher algo obrigatório: avisa pelo nome e abre o item', async () => {
      tocar('Remover Parmegiana de frango')
      buscar('marmita especial')
      fireEvent.click(await screen.findByRole('button', { name: /^Adicionar Marmita especial M/ }))
      tocar('Concluir')
      fireEvent.click(screen.getByRole('button', { name: 'Lançar pedido' }))
      expect(await screen.findByText('Escolha as opções de "Mistura" em Marmita especial.')).toBeTruthy()
      expect(botao('Bife acebolado')).toBeTruthy()
    })

    it('Enter lança o primeiro resultado com quantidade, tamanho e escolhas do texto', () => {
      buscar('2 bife acebolado m com farofa')
      fireEvent.keyDown(screen.getByRole('searchbox', { name: 'Escreva o que o cliente pediu' }), { key: 'Enter' })
      expect(pedido().getByText('R$ 48,00')).toBeTruthy()
      expect(botao('Farofa').getAttribute('aria-pressed')).toBe('true')
    })
  })
  describe('taxa pela zona do endereço digitado (loja com zona por raio)', () => {
    const taxaInput = () => document.querySelector('input[aria-label="Taxa de entrega"]') as HTMLInputElement
    const digitarEndereco = async () => {
      await abrirNoFormulario()
      fireEvent.change(await screen.findByLabelText('Rua'), { target: { value: 'Rua do Sítio' } })
      fireEvent.change(screen.getByLabelText('Número'), { target: { value: '12' } })
    }
    const ZONA_RAIO = { fora_da_area: false, zona_id: U(6), nome: 'Raio 4 km', taxa_cliente_centavos: 1100, valor_motoboy_centavos: 700, pedido_minimo_centavos: null, frete_gratis_acima_centavos: null }

    it('dentro do raio: manda o endereço ao servidor e preenche a taxa da zona', async () => {
      resolucao = ZONA_RAIO
      await digitarEndereco()
      await waitFor(() => expect((taxaInput()).value).toMatch(/11,00/), { timeout: 3000 })
      expect(corposResolver).toContainEqual({ endereco: { logradouro: 'Rua do Sítio', numero: '12' } })
      expect(screen.queryByText(/fora da área/)).toBeNull()
    })

    it('fora do raio: avisa que está fora da área de entrega', async () => {
      resolucao = { fora_da_area: true }
      await digitarEndereco()
      expect(await screen.findByText(/está fora da área de entrega/, undefined, { timeout: 3000 })).toBeTruthy()
    })

    it('sem coordenada: diz que não achou a zona e deixa digitar a taxa, sem cobrar R$ 0 calado', async () => {
      resolucao = { fora_da_area: true, sem_coordenada: true }
      await digitarEndereco()
      expect(await screen.findByText(/Não consegui achar este endereço no mapa/, undefined, { timeout: 3000 })).toBeTruthy()
      expect(screen.queryByText(/está fora da área de entrega/)).toBeNull()
      const taxa = taxaInput()
      fireEvent.change(taxa, { target: { value: '8' } })
      await waitFor(() => expect(taxa.value).toMatch(/8/))
    })

    it('só o bairro (sem rua): resolve pelo bairro, como antes', async () => {
      resolucao = { fora_da_area: false, zona_id: U(5), nome: 'Centro', taxa_cliente_centavos: 500, valor_motoboy_centavos: 300, pedido_minimo_centavos: null, frete_gratis_acima_centavos: null }
      await abrirNoFormulario()
      fireEvent.change(await screen.findByLabelText('Bairro'), { target: { value: 'Centro' } })
      await waitFor(() => expect((taxaInput()).value).toMatch(/5,00/), { timeout: 3000 })
      expect(corposResolver).toContainEqual({ bairro: 'Centro' })
    })
  })

  describe('reusa o que o cliente já deu', () => {
    const END = (n: number, rua: string) => ({
      id: U(n), cliente_id: U(3), apelido: null, logradouro: rua, numero: '10', complemento: null, bairro: 'Centro', cidade: null, uf: null,
      cep: null, referencia: null, ultimo_uso_em: AGORA, ativo: true, criado_em: AGORA,
    })

    it('vem com o último endereço escolhido e a última forma de pagamento sugerida', async () => {
      enderecosDoCliente = [END(7, 'Rua do Último'), END(8, 'Rua Antiga')]
      ultimaForma = 'debito'
      await abrirNoFormulario()
      await waitFor(async () => expect(((await screen.findByLabelText('Endereço do cliente')) as HTMLSelectElement).value).toBe(U(7)))
      expect(screen.queryByLabelText('Rua')).toBeNull()
      await waitFor(() => expect((screen.getByLabelText('Forma de pagamento') as HTMLSelectElement).value).toBe('debito'))
      // A dona troca quando quiser.
      fireEvent.change(screen.getByLabelText('Forma de pagamento'), { target: { value: 'pix' } })
      expect((screen.getByLabelText('Forma de pagamento') as HTMLSelectElement).value).toBe('pix')
      fireEvent.change(screen.getByLabelText('Endereço do cliente'), { target: { value: '' } })
      expect(screen.getByLabelText('Rua')).toBeTruthy()
    })

    it('cliente sem histórico: endereço em branco e dinheiro, como antes', async () => {
      await abrirNoFormulario()
      expect(((await screen.findByLabelText('Forma de pagamento')) as HTMLSelectElement).value).toBe('dinheiro')
      expect(await screen.findByLabelText('Rua', {}, ESPERA)).toBeTruthy()
    })
  })
})
