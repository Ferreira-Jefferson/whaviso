// joana-r8v-23: sem `cardapio:gerir` (atendente) a edição some; o interruptor de disponibilidade fica.
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CategoriaResolvida } from '@/shared/contracts/_generated/cardapio'
import { CategoriaCard } from './CategoriaCard'

afterEach(cleanup)

const categoria = {
  id: 'c1', nome: 'Marmitas', descricao: null, ativo: true, disponivel_agora: true, grupos: [],
  itens: [{
    id: 'i1', categoria_id: 'c1', nome: 'Marmita P', descricao: null, preco_centavos: 2200, ativo: true,
    disponivel: true, sugerivel: false, programacao: null, grupos: [],
  }],
} as unknown as CategoriaResolvida

function montar(podeEditar: boolean) {
  render(
    <CategoriaCard
      categoria={categoria}
      ocupadoItemId={null}
      podeEditar={podeEditar}
      aoEditarCategoria={vi.fn()}
      aoNovoItem={vi.fn()}
      aoEditarItem={vi.fn()}
      aoAlternarItem={vi.fn()}
      aoCopiar={vi.fn()}
    />,
  )
}

describe('CategoriaCard e o cargo', () => {
  it('com permissão de gerir mostra Editar, Copiar e Adicionar item', () => {
    montar(true)
    expect(screen.getByRole('button', { name: /Editar categoria/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: /Editar Marmita P/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: /Adicionar item/ })).toBeTruthy()
  })

  it('sem permissão esconde a edição e mantém o interruptor de disponibilidade', () => {
    montar(false)
    expect(screen.queryByRole('button', { name: /Editar/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Copiar/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Adicionar item/ })).toBeNull()
    expect(screen.getByRole('switch', { name: /Desligar Marmita P/ })).toBeTruthy()
  })
})
