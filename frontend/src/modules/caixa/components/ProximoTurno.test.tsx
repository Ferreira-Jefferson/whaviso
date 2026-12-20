// joana-r12-005: o resumo do caixa fechado diz o que fica para o próximo turno.
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { ResumoSessao } from './ResumoSessao'
import { relatorioMock } from './relatorio_mock'

describe('Fica para o próximo turno', () => {
  afterEach(cleanup)

  it('no caixa fechado mostra pedidos abertos e fiado em aberto com contagem e valor', () => {
    render(<ResumoSessao relatorio={relatorioMock({
      pedidos_abertos: { qtd: 2, total_centavos: 5000 }, fiado_em_aberto_qtd: 1, fiado_em_aberto_centavos: 2400,
    })} />)
    expect(screen.getByText('Fica para o próximo turno')).toBeTruthy()
    expect(screen.getByText(/Pedidos ainda abertos: 2 pedidos \(R\$\s*50,00\)/)).toBeTruthy()
    expect(screen.getByText(/Fiado em aberto: 1 pedido \(R\$\s*24,00\)/)).toBeTruthy()
  })

  it('cita o pedido com problema em linha própria', () => {
    render(<ResumoSessao relatorio={relatorioMock({ pedidos_problema_abertos: { qtd: 1, total_centavos: 2500, codigos: [] } })} />)
    expect(screen.getByText(/1 pedido com problema \(R\$\s*25,00\)/)).toBeTruthy()
  })

  it('cita os códigos dos pedidos com problema e diz quantos ficaram de fora do corte (joana-r15-001)', () => {
    render(<ResumoSessao relatorio={relatorioMock({
      pedidos_problema_abertos: { qtd: 12, total_centavos: 5600, codigos: ['MC-261220-004', 'MC-261220-014'] },
    })} />)
    expect(screen.getByText(/12 pedidos com problema \(R\$\s*56,00\): MC-261220-004, MC-261220-014 e mais 10/)).toBeTruthy()
  })

  it('no caixa aberto não mostra a passagem de turno', () => {
    const r = relatorioMock()
    render(<ResumoSessao relatorio={{ ...r, caixa: { ...r.caixa, status: 'aberto', fechado_em: null } }} />)
    expect(screen.queryByText('Fica para o próximo turno')).toBeNull()
  })
})
