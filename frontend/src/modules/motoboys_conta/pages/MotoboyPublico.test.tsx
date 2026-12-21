// Página pública do motoboy: mostra a semana e o acerto sem login, e a mesma mensagem para link
// inválido, expirado ou cancelado (a api responde 404 igual nos três casos).
import { cleanup, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import MotoboyPublico from './MotoboyPublico'

const TOKEN = 'a'.repeat(43)

function montar(resposta: Response) {
  const fetchMock = vi.fn(async () => resposta)
  vi.stubGlobal('fetch', fetchMock)
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[`/motoboy/${TOKEN}`]}>
        <Routes>
          <Route path="/motoboy/:token" element={<MotoboyPublico />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return fetchMock
}

const PAGINA = {
  motoboy_nome: 'Diego',
  loja_nome: 'Pizzaria Central',
  de: '2026-12-14',
  ate: '2026-12-20',
  expira_em: '2026-12-23T15:00:00.000Z',
  em_andamento: [],
  entregas: [
    { codigo: 'A-101', data: '2026-12-15', hora: '19:30', bairro: 'Centro', valor_centavos: 700, conta: true },
    { codigo: 'A-102', data: '2026-12-15', hora: '20:10', bairro: null, valor_centavos: 700, conta: false },
  ],
  acerto: {
    regime_pagamento: 'por_entrega',
    qtd_entregas: 1,
    entregas_centavos: 700,
    fixo_centavos: 0,
    ajustes_centavos: 0,
    total_centavos: 700,
    a_pagar_centavos: 700,
    pago: false,
    pagamentos: [],
  },
}

describe('MotoboyPublico', () => {
  it('mostra a corrida em andamento com endereço, referência e troco', async () => {
    montar(new Response(JSON.stringify({
      ...PAGINA,
      em_andamento: [{
        codigo: 'A-103', bairro: 'Centro', endereco: 'Rua das Flores, 12', referencia: 'Portão azul',
        forma_pagamento: 'dinheiro', total_centavos: 3500, troco_para_centavos: 10000,
        troco_centavos: 6500, situacao_pagamento: 'a_receber', falta_receber_centavos: 3500, dinheiro_com_motoboy_centavos: 3500, troco_insuficiente: false, valor_centavos: 800, problema: false, fiado: false,
      }],
    }), { status: 200 }))
    expect(await screen.findByText('Corrida em andamento')).toBeTruthy()
    expect(screen.getByText(/Rua das Flores, 12/)).toBeTruthy()
    expect(screen.getByText('Referência: Portão azul')).toBeTruthy()
    expect(screen.getByText(/troco para R\$\s?100,00: cobre R\$\s?35,00 e devolva R\$\s?65,00/)).toBeTruthy()
  })

  it('pedido com problema continua na corrida em andamento, marcado (diego-r12-004)', async () => {
    montar(new Response(JSON.stringify({
      ...PAGINA,
      em_andamento: [{
        codigo: 'A-9', bairro: 'Centro', endereco: 'Rua B, 2', referencia: null, forma_pagamento: 'dinheiro',
        total_centavos: 3000, troco_para_centavos: null, troco_centavos: null, situacao_pagamento: 'a_receber', falta_receber_centavos: 0, dinheiro_com_motoboy_centavos: 3000, troco_insuficiente: false, valor_centavos: 500, problema: true, fiado: false,
      }],
    }), { status: 200 }))
    expect(await screen.findByText('Corrida em andamento')).toBeTruthy()
    expect(screen.getByText(/Com problema, fale com a loja/)).toBeTruthy()
  })

  it('pedido fiado: não manda cobrar e fica fora do dinheiro a devolver (diego-r13-001)', async () => {
    const base = { bairro: 'Centro', endereco: 'Rua A, 1', referencia: null, troco_para_centavos: null, troco_centavos: null, situacao_pagamento: 'a_receber', falta_receber_centavos: 0, dinheiro_com_motoboy_centavos: 0, troco_insuficiente: false, valor_centavos: 500, problema: false }
    montar(new Response(JSON.stringify({
      ...PAGINA,
      em_andamento: [
        { ...base, codigo: 'F-1', forma_pagamento: 'dinheiro', total_centavos: 4400, fiado: false, dinheiro_com_motoboy_centavos: 4400 },
        { ...base, codigo: 'F-2', forma_pagamento: 'dinheiro', total_centavos: 1000, fiado: true, situacao_pagamento: 'fiado' },
      ],
    }), { status: 200 }))
    expect(await screen.findByText(/Dinheiro a devolver à loja no fim: R\$\s?44,00/)).toBeTruthy()
    expect(screen.getByText(/Fiado \(paga depois\): não cobrar na porta/)).toBeTruthy()
    expect(screen.queryByText(/cobre R\$\s?10,00/)).toBeNull()
  })

  it('mostra o total de cada pedido, quanto cobrar e a soma do dinheiro a devolver à loja', async () => {
    const base = { bairro: 'Centro', endereco: 'Rua A, 1', referencia: null, troco_para_centavos: null, troco_centavos: null, situacao_pagamento: 'a_receber', falta_receber_centavos: 0, dinheiro_com_motoboy_centavos: 0, troco_insuficiente: false, valor_centavos: 500, problema: false, fiado: false }
    montar(new Response(JSON.stringify({
      ...PAGINA,
      em_andamento: [
        { ...base, codigo: 'A-1', forma_pagamento: 'pix', total_centavos: 2800 },
        { ...base, codigo: 'A-2', forma_pagamento: 'dinheiro', total_centavos: 3000, troco_para_centavos: 5000, troco_centavos: 2000, dinheiro_com_motoboy_centavos: 3000 },
        { ...base, codigo: 'A-3', forma_pagamento: 'credito', total_centavos: 3400 },
        { ...base, codigo: 'A-4', forma_pagamento: 'dinheiro', total_centavos: 2000, dinheiro_com_motoboy_centavos: 2000 },
      ],
    }), { status: 200 }))
    expect(await screen.findByText(/Dinheiro a devolver à loja no fim: R\$\s?50,00/)).toBeTruthy()
    expect(screen.getByText(/Total do pedido: R\$\s?34,00/)).toBeTruthy()
    expect(screen.getByText(/Cartão de crédito na entrega: cobre R\$\s?34,00 na maquininha/)).toBeTruthy()
    expect(screen.getByText(/troco para R\$\s?50,00: cobre R\$\s?30,00 e devolva R\$\s?20,00/)).toBeTruthy()
  })

  it('sem corrida em andamento, a seção não aparece', async () => {
    montar(new Response(JSON.stringify(PAGINA), { status: 200 }))
    expect(await screen.findByText('Olá, Diego')).toBeTruthy()
    expect(screen.queryByText('Corrida em andamento')).toBeNull()
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('mostra o acerto e as entregas, sem enviar login nem loja', async () => {
    const fetchMock = montar(new Response(JSON.stringify(PAGINA), { status: 200 }))
    expect(await screen.findByText('Olá, Diego')).toBeTruthy()
    expect(screen.getByText('Pizzaria Central')).toBeTruthy()
    expect(screen.getByText('A pagar nesta semana. 1 entrega.')).toBeTruthy()
    expect(screen.getByText('Pedido A-101')).toBeTruthy()
    expect(screen.getByText(/Centro/)).toBeTruthy()
    expect(screen.getByText('Estornada: não entra no acerto.')).toBeTruthy()

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toContain(`/v1/contas-pagar/motoboy-publico/${TOKEN}`)
    const headers = new Headers(init?.headers)
    expect(headers.get('authorization')).toBeNull()
    expect(headers.get('x-loja-id')).toBeNull()
  })

  it('semana paga mostra o pagamento', async () => {
    const paga = {
      ...PAGINA,
      acerto: {
        ...PAGINA.acerto,
        a_pagar_centavos: 0,
        pago: true,
        pagamentos: [{ periodo_inicio: '2026-12-14', periodo_fim: '2026-12-20', total_pago_centavos: 700, pago_em: '2026-12-21T12:00:00.000Z' }],
      },
    }
    montar(new Response(JSON.stringify(paga), { status: 200 }))
    expect(await screen.findByText('Semana paga. 1 entrega.')).toBeTruthy()
    expect(screen.getByText(/Pago .*700|Pago R\$/)).toBeTruthy()
  })

  it('entrega fora da área (R$ 0,00) explica por que não tem taxa', async () => {
    const fora = { ...PAGINA, entregas: [{ codigo: 'A-103', data: '2026-12-15', hora: '21:00', bairro: 'Sítio', valor_centavos: 0, conta: true }] }
    montar(new Response(JSON.stringify(fora), { status: 200 }))
    expect(await screen.findByText('Pedido A-103')).toBeTruthy()
    expect(screen.getByText(/Sem taxa: esta entrega ficou fora da área da loja/)).toBeTruthy()
  })

  it('link inválido, expirado ou cancelado mostra a mesma mensagem', async () => {
    montar(new Response(JSON.stringify({ error: { code: 'link_invalido', message: 'Link inválido' } }), { status: 404 }))
    expect(await screen.findByText('Este link não funciona mais. Peça um link novo para a loja.')).toBeTruthy()
    expect(screen.queryByText(/Olá/)).toBeNull()
  })
})
