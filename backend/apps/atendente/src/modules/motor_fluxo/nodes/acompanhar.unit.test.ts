import { describe, expect, it } from 'vitest'
import { acompanharNode } from './acompanhar'
import type { EntradaTurno } from '../tipos'

async function responder(pedidoStatus: string | null): Promise<string> {
  const entrada = { estado: { codigo: 'A12' }, pedidoStatus, loja: { modo: 'normal' } } as unknown as EntradaTurno
  const s = await acompanharNode.executar(entrada, {}, { loja_id: 'l', conversa_id: 'c' })
  const m = s.mensagens[0] as { texto: string }
  return m.texto
}

describe('acompanhar', () => {
  it('pedido cancelado diz que foi cancelado, com o código', async () => {
    const t = await responder('cancelado')
    expect(t).toContain('foi cancelado')
    expect(t).toContain('(A12)')
    expect(t).not.toContain('em andamento')
  })
  it('status sem mensagem própria segue como em andamento', async () => {
    expect(await responder('desconhecido')).toContain('em andamento')
  })
})
