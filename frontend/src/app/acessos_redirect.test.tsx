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

describe('rota /primeiros-passos (kenji-r6-p3-08)', () => {
  it('redireciona para /onboarding em vez de dar 404', async () => {
    const rota = achar(rotas, '/primeiros-passos')
    expect(rota).toBeDefined()
    render(
      <MemoryRouter initialEntries={['/primeiros-passos']}>
        <Routes>
          <Route path="/primeiros-passos" element={rota?.element} />
          <Route path="/onboarding" element={<p>Tela de primeiros passos</p>} />
        </Routes>
      </MemoryRouter>,
    )
    expect(await screen.findByText('Tela de primeiros passos')).toBeTruthy()
  })
})

describe('rota /entregas (kenji-r7v-11)', () => {
  it('redireciona para /despacho em vez de dar 404', async () => {
    const rota = achar(rotas, '/entregas')
    expect(rota).toBeDefined()
    render(
      <MemoryRouter initialEntries={['/entregas']}>
        <Routes>
          <Route path="/entregas" element={rota?.element} />
          <Route path="/despacho" element={<p>Tela de entregas</p>} />
        </Routes>
      </MemoryRouter>,
    )
    expect(await screen.findByText('Tela de entregas')).toBeTruthy()
  })
})
