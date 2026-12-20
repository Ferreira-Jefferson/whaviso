// Conversa de cliente suspeito: selo na lista com o aviso visível.
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { ConversaListaItem } from '@/shared/contracts/_generated/conversas'
import { ItemConversa } from './ItemConversa'

const base = {
  id: 'c1',
  status: 'robo',
  cliente: { id: 'u1', nome: 'Ana', rotulo: 'Cliente 1' },
  ultima_mensagem: null,
  nao_lidas: 0,
  atualizado_em: '2026-12-20T10:00:00Z',
  janela_aberta: true,
} as unknown as ConversaListaItem

describe('ItemConversa: cliente suspeito', () => {
  afterEach(cleanup)

  it('mostra o selo Suspeito', () => {
    render(<ItemConversa item={{ ...base, cliente_suspeito: true, cliente_suspeito_motivo: 'golpe' }} selecionada={false} aoSelecionar={() => {}} />)
    expect(screen.getByText('Suspeito')).toBeTruthy()
  })

  it('cliente comum não tem selo', () => {
    render(<ItemConversa item={base} selecionada={false} aoSelecionar={() => {}} />)
    expect(screen.queryByText('Suspeito')).toBeNull()
  })
})
