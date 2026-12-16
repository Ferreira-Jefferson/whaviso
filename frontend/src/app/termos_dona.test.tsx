// Termos que a dona de uma marmitaria entende (cida-r1-p3-termos) e abas que não cortam no celular
// (cida-r1-p3-cortados). O menu e o título da tela usam o mesmo nome.
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Tabs } from '@/shared/ui'
import { ROTAS } from './rotas'

const rotulo = (caminho: string) => ROTAS.find((r) => r.caminho === caminho)?.rotulo

describe('termos do menu', () => {
  it('fiscal e fidelidade têm nome em português simples', () => {
    expect(rotulo('fiscal')).toBe('Notas fiscais')
    expect(rotulo('fidelidade')).toBe('Clientes fiéis')
  })

  it('nenhum rótulo do menu usa o jargão antigo', () => {
    const proibidos = ['Fiscal', 'Fidelidade', 'Despacho', 'Atendente em silêncio']
    for (const r of ROTAS) expect(proibidos).not.toContain(r.rotulo)
  })
})

describe('abas no celular', () => {
  it('as abas quebram de linha em vez de rolar e cortar', () => {
    render(
      <Tabs
        ariaLabel="Seções"
        ativa="a"
        aoMudar={() => undefined}
        itens={[
          { id: 'a', rotulo: 'Horário', conteudo: null },
          { id: 'b', rotulo: 'Agendamento', conteudo: null },
          { id: 'c', rotulo: 'Exceções', conteudo: null },
        ]}
      />,
    )
    const lista = screen.getByRole('tablist', { name: 'Seções' })
    expect(lista.className).toContain('flex-wrap')
    expect(lista.className).not.toContain('overflow-x-auto')
    expect(screen.getByRole('tab', { name: 'Exceções' })).toBeTruthy()
  })
})
