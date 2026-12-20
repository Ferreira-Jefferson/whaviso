import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { MensagemSaida } from '@/shared/contracts/_generated/conversas'
import { Mensagem } from './Mensagem'
import { mostrarRotuloAutor } from '../estados'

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

describe('rótulo da automação em mensagens seguidas', () => {
  it('a automação leva o rótulo mesmo depois de outra mensagem dela', () => {
    expect(mostrarRotuloAutor({ autor: 'ia' }, { autor: 'ia' })).toBe(true)
  })

  it('o aviso de status (autor ia) mostra Automação na bolha', () => {
    const m = {
      id: 'm2',
      autor: 'ia',
      tipo: 'texto',
      conteudo: 'O pedido MC-1 está em preparo. Falta pouco.',
      criado_em: '2026-12-20T15:00:00Z',
    } as unknown as MensagemSaida
    render(<Mensagem mensagem={m} mostrarAutor={mostrarRotuloAutor({ autor: 'ia' }, m)} />)
    expect(screen.getByText('Automação')).toBeTruthy()
  })

  it('o mesmo autor humano seguido continua agrupado', () => {
    expect(mostrarRotuloAutor({ autor: 'humano' }, { autor: 'humano' })).toBe(false)
  })
})
