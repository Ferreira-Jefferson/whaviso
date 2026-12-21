// O título padrão da aba é o mesmo da landing: nenhuma tela do painel mostra outro (helena-r9-004).
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

describe('título da aba', () => {
  it('index.html usa o título padrão das telas', () => {
    const html = readFileSync(resolve(__dirname, '../../index.html'), 'utf8')
    expect(html).toContain('<title>Whaviso | Pedidos de restaurante por WhatsApp</title>')
    expect(html).not.toContain('Pedido não se perde')
  })
})
