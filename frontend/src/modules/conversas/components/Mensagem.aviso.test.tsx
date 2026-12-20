import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { MensagemSaida } from '@/shared/contracts/_generated/conversas'
import { Mensagem } from './Mensagem'

describe('aviso de status na conversa', () => {
  it('leva o rótulo Automação', () => {
    const m = {
      id: 'm1',
      autor: 'sistema',
      tipo: 'texto',
      conteudo: 'O pedido está em preparo',
      criado_em: '2026-12-20T15:00:00Z',
    } as unknown as MensagemSaida
    render(<Mensagem mensagem={m} />)
    expect(screen.getByText('Automação')).toBeTruthy()
    expect(screen.getByText(/O pedido está em preparo/)).toBeTruthy()
  })
})
