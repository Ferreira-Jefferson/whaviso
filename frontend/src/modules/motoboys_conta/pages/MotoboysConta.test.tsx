// Tela Motoboys: cadastro com a lista de lojas chegando depois do primeiro render (carga direta
// pelo endereço ou F5) e seletor de loja que diz a verdade.
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

// Peça de várias lojas, com teste próprio em shared/trazer_de_loja.
vi.mock('@/shared/trazer_de_loja', () => ({ TrazerDeLoja: () => null, AvisoSoDestaLoja: () => null }))
vi.mock('@/shared/tenant', () => ({ useTenant: () => ({ lojas: [], lojaAtiva: null }) }))
import { definirLojaAtiva } from '@/shared/api_client'
import { ToastProvider } from '@/shared/ui'

vi.mock('@/shared/supabase', () => ({
  getSession: async () => ({ access_token: 'tok-1', user: { id: 'user-1' } }),
  onAuthStateChange: () => () => undefined,
  getAccessToken: async () => 'tok-1',
  renovarSessao: async () => 'tok-2',
  signOut: vi.fn(async () => undefined),
}))

const mutar = vi.fn()
vi.mock('../api', async (original) => ({
  ...(await original<typeof import('../api')>()),
  useSalvarMotoboy: () => ({ mutate: mutar, isPending: false }),
  useDetalheMotoboy: () => ({ isPending: false, isError: false, data: undefined }),
}))

import MotoboysConta from './MotoboysConta'

const L1 = '11111111-1111-4111-8111-111111111111'
const L2 = '22222222-2222-4222-8222-222222222222'
const json = (o: unknown) => new Response(JSON.stringify(o), { status: 200 })

function montar(lojas: Array<{ id: string; nome: string }>, atraso: Promise<void>) {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url.includes('/v1/motoboys-conta')) {
      await atraso
      return json({ itens: [], lojas: lojas.map((l) => ({ ...l, pode_gerir: true })) })
    }
    return json({ motoboys: [], total_centavos: 0 })
  }))
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <MemoryRouter><MotoboysConta /></MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  )
}

async function abrirCadastro() {
  const botoes = await screen.findAllByRole('button', { name: /Novo motoboy/ })
  fireEvent.click(botoes[0]!)
  const nome = await screen.findByPlaceholderText('Nome do motoboy')
  fireEvent.change(nome, { target: { value: 'Diego' } })
  return screen.getByRole('button', { name: 'Cadastrar' })
}

describe('MotoboysConta: cadastro', () => {
  beforeAll(() => {
    // jsdom não implementa showModal/close.
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.removeAttribute('open')
    }
  })
  beforeEach(() => mutar.mockReset())
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    definirLojaAtiva(null)
  })

  it('com uma loja só, cadastra nela mesmo quando a lista chega depois do primeiro render', async () => {
    let liberar!: () => void
    montar([{ id: L1, nome: 'Marmitaria da Cida' }], new Promise<void>((r) => { liberar = r }))
    expect(screen.queryByRole('button', { name: /Novo motoboy/ })).toBeNull()
    liberar()
    fireEvent.click(await abrirCadastro())
    expect(screen.queryByText('Escolha a loja onde o motoboy atende.')).toBeNull()
    expect(mutar).toHaveBeenCalledTimes(1)
    expect(mutar.mock.calls[0]![0]).toMatchObject({ lojaId: L1, nome: 'Diego' })
  })

  it('com duas lojas, o campo Loja mostra e envia a loja ativa sem precisar trocar', async () => {
    definirLojaAtiva(L2)
    montar([{ id: L1, nome: 'Kenji Sushi Bar' }, { id: L2, nome: 'Vó Lurdes' }], Promise.resolve())
    fireEvent.click(await abrirCadastro())
    const campo = screen.getByRole('combobox', { name: 'Loja' }) as HTMLSelectElement
    expect(campo.value).toBe(L2)
    expect(mutar.mock.calls[0]![0]).toMatchObject({ lojaId: L2 })
  })

  it('o dono pode trocar a loja e o cadastro vai para a loja escolhida', async () => {
    definirLojaAtiva(L2)
    montar([{ id: L1, nome: 'Kenji Sushi Bar' }, { id: L2, nome: 'Vó Lurdes' }], Promise.resolve())
    const cadastrar = await abrirCadastro()
    fireEvent.change(screen.getByRole('combobox', { name: 'Loja' }), { target: { value: L1 } })
    fireEvent.click(cadastrar)
    await waitFor(() => expect(mutar).toHaveBeenCalled())
    expect(mutar.mock.calls[0]![0]).toMatchObject({ lojaId: L1 })
  })

  it('com uma loja, o formulário diz em qual loja o motoboy será cadastrado', async () => {
    montar([{ id: L1, nome: 'Marmitaria da Cida' }], Promise.resolve())
    await abrirCadastro()
    expect(screen.getByText(/Loja do cadastro:/).textContent).toContain('Marmitaria da Cida')
  })

  it('com duas lojas, o formulário nomeia a loja do cadastro antes de salvar', async () => {
    definirLojaAtiva(L2)
    montar([{ id: L1, nome: 'Kenji Sushi Bar' }, { id: L2, nome: 'Vó Lurdes' }], Promise.resolve())
    await abrirCadastro()
    expect(screen.getByText(/será cadastrado em/).textContent).toContain('Vó Lurdes')
  })

  it('a tela vazia fala em Entregas, o nome atual da tela de despacho', async () => {
    montar([{ id: L1, nome: 'Loja' }], Promise.resolve())
    const vazio = await screen.findByText('Nenhum motoboy ainda')
    expect(within(vazio.parentElement!).getByText(/atribuir entregas na tela Entregas/)).toBeTruthy()
  })
})

describe('MotoboysConta: desativar', () => {
  const GRUPO = '33333333-3333-4333-8333-333333333333'
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  function lista(ativo: boolean) {
    return {
      itens: [{
        id: GRUPO, nome: 'Rafa errado', veiculo: 'moto',
        lojas: [{ loja_id: L1, loja_nome: 'Marmitaria', motoboy_id: '44444444-4444-4444-8444-444444444444', pessoa_id: '55555555-5555-4555-8555-555555555555', ativo, pode_gerir: true }],
      }],
      lojas: [{ id: L1, nome: 'Marmitaria', pode_gerir: true }],
    }
  }

  it('Desativar muda o estado do motoboy e oferece Reativar, sem apagar a linha', async () => {
    const chamadas: string[] = []
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      chamadas.push(`${init?.method ?? 'GET'} ${url.replace(/^.*\/v1/, '')}`)
      if (url.endsWith('/desativar')) return json(lista(false))
      if (url.endsWith('/reativar')) return json(lista(true))
      if (url.includes('/v1/motoboys-conta')) return json(lista(true))
      return json({ motoboys: [], total_centavos: 0 })
    }))
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <ToastProvider>
          <MemoryRouter><MotoboysConta /></MemoryRouter>
        </ToastProvider>
      </QueryClientProvider>,
    )
    // Ação que se desfaz: desativa na hora, sem confirmação, e oferece Desfazer.
    fireEvent.click(await screen.findByRole('button', { name: 'Desativar' }))
    expect(await screen.findByRole('button', { name: 'Reativar' })).toBeTruthy()
    expect(screen.getByText('Inativo')).toBeTruthy()
    expect(screen.getByText('Rafa errado')).toBeTruthy()
    expect(chamadas).toContain(`POST /motoboys-conta/${GRUPO}/lojas/${L1}/desativar`)
    // Desfazer reativa o motoboy.
    fireEvent.click(await screen.findByRole('button', { name: 'Desfazer' }))
    await waitFor(() => expect(chamadas).toContain(`POST /motoboys-conta/${GRUPO}/lojas/${L1}/reativar`))
    expect(await screen.findByRole('button', { name: 'Desativar' })).toBeTruthy()
  })
})

describe('MotoboysConta: nome repetido', () => {
  const G1 = '33333333-3333-4333-8333-333333333333'
  const G2 = '66666666-6666-4666-8666-666666666666'
  const linha = (g: string, lojaId: string, lojaNome: string) => ({
    id: g, nome: 'Bruno', veiculo: 'moto',
    lojas: [{ loja_id: lojaId, loja_nome: lojaNome, motoboy_id: g.replace(/^3|^6/, '7'), pessoa_id: g.replace(/^3|^6/, '8'), ativo: true, pode_gerir: true }],
  })
  beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) { this.setAttribute('open', '') }
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) { this.removeAttribute('open') }
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    definirLojaAtiva(null)
  })

  function montarComBruno() {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.includes('/v1/motoboys-conta')) {
        return json({
          itens: [linha(G1, L1, 'Vó Lurdes'), linha(G2, L2, 'Kenji Sushi Bar')],
          lojas: [{ id: L1, nome: 'Vó Lurdes', pode_gerir: true }, { id: L2, nome: 'Kenji Sushi Bar', pode_gerir: true }],
        })
      }
      return json({})
    }))
    definirLojaAtiva(L1)
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <ToastProvider><MemoryRouter><MotoboysConta /></MemoryRouter></ToastProvider>
      </QueryClientProvider>,
    )
  }

  it('avisa do nome repetido na loja e só cadastra depois de confirmar que é outra pessoa', async () => {
    mutar.mockReset()
    montarComBruno()
    await screen.findAllByText('Bruno')
    fireEvent.click((await screen.findAllByRole('button', { name: /Novo motoboy/ }))[0]!)
    fireEvent.change(await screen.findByPlaceholderText('Nome do motoboy'), { target: { value: 'bruno' } })
    expect(await screen.findByText(/Já existe um motoboy chamado Bruno nesta/)).toBeTruthy()
    const cadastrar = screen.getByRole('button', { name: 'Cadastrar' }) as HTMLButtonElement
    expect(cadastrar.disabled).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: /É outra pessoa/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Cadastrar' }))
    await waitFor(() => expect(mutar).toHaveBeenCalledTimes(1))
  })

  it('o seletor Unir diferencia os cadastros com o nome da loja', async () => {
    montarComBruno()
    const seletor = (await screen.findAllByRole('combobox', { name: 'Unir outro cadastro a Bruno' }))[0]!
    const rotulos = Array.from((seletor as HTMLSelectElement).options).map((o) => o.textContent)
    expect(rotulos).toContain('Bruno (Kenji Sushi Bar, moto)')
  })

  it('o formulário avisa que sem telefone o motoboy não recebe avisos', async () => {
    montar([{ id: L1, nome: 'Marmitaria' }], Promise.resolve())
    await abrirCadastro()
    expect(screen.getByText(/Sem telefone, o motoboy não recebe os avisos/)).toBeTruthy()
  })

  it('Esc com nome digitado pergunta "Descartar?" e só fecha ao confirmar (kenji-r11-001)', async () => {
    montar([{ id: L1, nome: 'Loja' }], Promise.resolve())
    await abrirCadastro()
    const dialogo = screen.getByPlaceholderText('Nome do motoboy').closest('dialog')!
    fireEvent(dialogo, new Event('cancel', { cancelable: true }))
    const pergunta = screen.getByText('Descartar o que você digitou?').closest('dialog')!
    expect(pergunta.hasAttribute('open')).toBe(true)
    expect(screen.getByPlaceholderText('Nome do motoboy')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Continuar editando' }))
    expect((screen.getByPlaceholderText('Nome do motoboy') as HTMLInputElement).value).toBe('Diego')
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Descartar' }))
    await waitFor(() => expect(dialogo.hasAttribute('open')).toBe(false))
  })

  it('Esc sem nada digitado fecha direto, sem pergunta', async () => {
    montar([{ id: L1, nome: 'Loja' }], Promise.resolve())
    const botoes = await screen.findAllByRole('button', { name: /Novo motoboy/ })
    fireEvent.click(botoes[0]!)
    const dialogo = (await screen.findByPlaceholderText('Nome do motoboy')).closest('dialog')!
    fireEvent(dialogo, new Event('cancel', { cancelable: true }))
    expect(screen.getByText('Descartar o que você digitou?').closest('dialog')!.hasAttribute('open')).toBe(false)
    expect(dialogo.hasAttribute('open')).toBe(false)
  })
})
