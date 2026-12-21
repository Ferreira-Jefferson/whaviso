// A contagem do topo e a numeração da lista contam as mesmas etapas: a opcional (motoboy) não
// entra na conta e não leva número.
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'
import type { OnboardingSaida } from '@/shared/contracts/_generated/onboarding'
import { ChecklistOnboarding } from './ChecklistOnboarding'

const etapa = (chave: OnboardingSaida['etapas'][number]['chave'], concluida: boolean, opcional = false) => ({
  chave,
  concluida,
  opcional,
  concluida_em: null,
})

const dados: OnboardingSaida = {
  loja_id: '11111111-1111-4111-8111-111111111111',
  etapas: [
    etapa('horario', true),
    etapa('cardapio', true),
    etapa('zona', true),
    etapa('motoboy', true, true),
    etapa('numero', false),
    etapa('primeiro_pedido', true),
  ],
  concluidas: 4,
  total: 5,
  percentual: 80,
  completo: false,
  iniciado_em: '2026-01-01T00:00:00.000Z',
  primeiro_pedido_em: null,
  tempo_ate_primeiro_pedido_min: null,
}

afterEach(cleanup)

describe('ChecklistOnboarding', () => {
  it('numera só as 5 etapas obrigatórias e marca o motoboy como opcional', () => {
    render(
      <MemoryRouter>
        <ChecklistOnboarding dados={dados} />
      </MemoryRouter>,
    )
    expect(screen.getByText(/4 de 5 etapas obrigatórias concluídas/)).toBeTruthy()
    expect(screen.getByText(/Etapa 4:/)).toBeTruthy()
    expect(screen.getByText(/Etapa 5:/)).toBeTruthy()
    expect(screen.queryByText(/Etapa 6:/)).toBeNull()
    // O título já diz "(opcional)": sem o prefixo repetido (marcos-r10-p3-opcional-repetido).
    expect(screen.queryByText(/Etapa opcional:/)).toBeNull()
    expect(screen.getByText(/Motoboy \(opcional\)/)).toBeTruthy()
    expect(screen.getByText(/marcadas com \+ são opcionais/)).toBeTruthy()
  })

  it('a etapa do motoboy manda para a tela Motoboys, não para Pessoas', () => {
    const pendente = { ...dados, etapas: dados.etapas.map((e) => (e.chave === 'motoboy' ? { ...e, concluida: false } : e)) }
    render(
      <MemoryRouter>
        <ChecklistOnboarding dados={pendente} />
      </MemoryRouter>,
    )
    expect(screen.getByText(/Na tela Motoboys, toque em Novo motoboy/)).toBeTruthy()
    expect(screen.queryByText(/Em Pessoas, crie/)).toBeNull()
    expect(screen.getByRole('link', { name: /Cadastrar motoboy/ }).getAttribute('href')).toBe('/motoboys')
  })

  it('cargo sem a permissão do número não vê a etapa Conectar número e a lista diz que ela fica com o dono', () => {
    render(
      <MemoryRouter>
        <ChecklistOnboarding dados={dados} pode={(p) => p !== 'numeros_whatsapp:conectar'} />
      </MemoryRouter>,
    )
    expect(screen.queryByText('Conectar número')).toBeNull()
    expect(screen.queryByText('Próximo passo')).toBeNull()
    expect(screen.getByText(/1 passo fica com o dono da loja/)).toBeTruthy()
  })

  it('dono leva o link Conectar número como próximo passo', () => {
    render(
      <MemoryRouter>
        <ChecklistOnboarding dados={dados} pode={() => true} />
      </MemoryRouter>,
    )
    expect(screen.getByText('Conectar número')).toBeTruthy()
    expect(screen.getByText('Próximo passo')).toBeTruthy()
  })

  it('a etapa opcional do Pix fala da chave por loja e leva para Pagamentos (cida-r6-p3-pix-passos)', () => {
    const comPix = {
      ...dados,
      etapas: [...dados.etapas.slice(0, 4), etapa('pix', false, true), ...dados.etapas.slice(4)],
    }
    render(
      <MemoryRouter>
        <ChecklistOnboarding dados={comPix} />
      </MemoryRouter>,
    )
    expect(screen.getByText(/Chave Pix \(opcional\)/)).toBeTruthy()
    expect(screen.getByText(/Cada loja tem a sua chave/)).toBeTruthy()
    expect(screen.getByRole('link', { name: /Cadastrar chave Pix/ }).getAttribute('href')).toBe('/pagamentos?aba=pix')
    expect(screen.getByText(/4 de 5 etapas obrigatórias concluídas/)).toBeTruthy()
  })
})
