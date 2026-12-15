// /acessos (o nome que aparece no menu) leva para /equipe, onde a tela de acessos vive.
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MemoryRouter, Routes, Route } from 'react-router'
import { rotas } from './arvore'
import type { RouteObject } from 'react-router'

function achar(lista: RouteObject[], caminho: string): RouteObject | undefined {
  for (const r of lista) {
    if (r.path === caminho) return r
    const filha = r.children ? achar(r.children, caminho) : undefined
    if (filha) return filha
  }
  return undefined
}

describe('rota /acessos', () => {
  it('redireciona para /equipe', async () => {
    const rota = achar(rotas, '/acessos')
    expect(rota).toBeDefined()
    render(
      <MemoryRouter initialEntries={['/acessos']}>
        <Routes>
          <Route path="/acessos" element={rota?.element} />
          <Route path="/equipe" element={<p>Tela de equipe</p>} />
        </Routes>
      </MemoryRouter>,
    )
    expect(await screen.findByText('Tela de equipe')).toBeTruthy()
  })
})
