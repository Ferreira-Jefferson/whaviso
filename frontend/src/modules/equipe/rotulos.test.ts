import { describe, expect, it } from 'vitest'
import { RESUMO_CARGOS, agruparConvites } from './rotulos'
import type { Convite } from './api'

describe('Resumo do cargo de gerente no convite', () => {
  it('o "Não pode" cita as chaves da IA, do WhatsApp e do Pix', () => {
    const gerente = RESUMO_CARGOS.find((r) => r.cargo === 'gerente')!
    const texto = gerente.naoPode.join('; ')
    expect(texto).toMatch(/IA/)
    expect(texto).toMatch(/WhatsApp/)
    expect(texto).toMatch(/Pix/)
  })
})

const L1 = '11111111-1111-4111-8111-111111111111'
const L2 = '22222222-2222-4222-8222-222222222222'
const convite = (id: string, loja: string, email: string | null, papel: Convite['papel'] = 'financeiro'): Convite => ({
  id, loja_id: loja, email, papel, expira_em: '2026-12-22T00:00:00.000Z', criado_em: '2026-12-15T00:00:00.000Z',
})

describe('agruparConvites (tania-r7v-22)', () => {
  it('a mesma pessoa convidada para 2 lojas vira 1 linha com as 2 lojas', () => {
    const g = agruparConvites([convite('a', L1, 'tania@x.lab'), convite('b', L2, 'Tania@x.lab')])
    expect(g).toHaveLength(1)
    expect(g[0]!.convites.map((c) => c.loja_id)).toEqual([L1, L2])
  })

  it('cargos diferentes do mesmo e-mail e convites por link ficam em linhas separadas', () => {
    const g = agruparConvites([
      convite('a', L1, 'x@x.lab'), convite('b', L2, 'x@x.lab', 'atendente'), convite('c', L1, null), convite('d', L2, null),
    ])
    expect(g).toHaveLength(4)
  })
})

describe('cargos que a tela convida (tania-r8v-34)', () => {
  it('o convidado de leitura tem resumo próprio', () => {
    const c = RESUMO_CARGOS.find((r) => r.cargo === 'convidado')
    expect(c?.titulo).toContain('só leitura')
  })
})
