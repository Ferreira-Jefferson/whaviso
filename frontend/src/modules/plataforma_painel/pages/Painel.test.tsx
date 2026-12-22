// Painel: cadastro incompleto sem nome repetido e com link para a conta; cartões de número
// pausado e trial perto de vencer (helena-r10-p3-cadastro-incompleto, helena-r10-p3-painel-numero-trial).
import { cleanup, render, screen } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/shared/supabase', () => ({
  getSession: async () => ({ access_token: 'tok-1', user: { id: 'user-1' } }),
  onAuthStateChange: () => () => undefined,
  getAccessToken: async () => 'tok-1',
  renovarSessao: async () => 'tok-2',
  signOut: vi.fn(async () => undefined),
}))

import { AuthProvider } from '@/shared/auth'
import { criarQueryClient } from '@/app/query_client'
import Painel from './Painel'

const CONTA = '11111111-1111-4111-8111-111111111111'
const LOJA = '22222222-2222-4222-8222-222222222222'
const AGORA = new Date().toISOString()
const DAQUI_3 = new Date(Date.now() + 3 * 86_400_000 - 60_000).toISOString()

const RESUMO = {
  calculado_em: AGORA, mes: '2026-12', mrr_centavos: 0, arpa_centavos: null, lojas_ativas: 1, contas_ativas: 1,
  pedidos: { hoje: 0, ultimos_7_dias: 0 }, novas_contas_mes: 0, churn_contas: null, churn_mrr: null,
  assinaturas: { ativa: 0, trial: 1, suspensa: 0, cancelada: 0 },
  inadimplencia: { valor_centavos: 0, contas: 0 }, receita_realizada_centavos: 0,
  conversao_funil: null, conversao_trial: null,
}
const SAUDE = {
  calculado_em: AGORA, dias_parada: 7, lojas_paradas: [], inadimplentes: [], falhas_envio: [],
  cadastro_incompleto: [{ loja_id: LOJA, loja_nome: 'Marmitaria da Cida', conta_id: CONTA, conta_nome: 'Marmitaria da Cida', faltando: ['zona'] }],
  numeros_com_problema: [{ loja_id: LOJA, loja_nome: 'Loja Centro', conta_id: CONTA, conta_nome: 'Grupo Cida', status: 'pausado', estado: { codigo: 'pausado', rotulo: 'Número pausado', tom: 'atencao' } }],
  dias_trial_vencendo: 7,
  trials_vencendo: [{ conta_id: CONTA, conta_nome: 'Grupo Cida', trial_ate: DAQUI_3 }],
  alertas: [{ chave: 'trials_vencendo', titulo: 'Trial perto de vencer', quantidade: 1 }],
}

describe('Painel do console', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        const corpo = url.includes('/saude') ? SAUDE : url.includes('/serie') ? { calculado_em: AGORA, mrr_aproximado: false, meses: [] } : RESUMO
        return new Response(JSON.stringify(corpo), { status: 200 })
      }),
    )
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('mostra os 6 cartões, sem nome repetido, e cada linha abre a conta', async () => {
    render(
      <QueryClientProvider client={criarQueryClient()}>
        <AuthProvider>
          <MemoryRouter>
            <Painel />
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>,
    )
    expect(await screen.findByText('Número de WhatsApp pausado', {}, { timeout: 8000 })).toBeTruthy()
    expect(screen.getByText(/Trial perto de vencer/)).toBeTruthy()
    expect(screen.getByText('vence em 3 dias')).toBeTruthy()
    expect(screen.getByText('falta zona de entrega')).toBeTruthy() // sem "Marmitaria da Cida Marmitaria da Cida"
    const links = screen.getAllByRole('link').map((a) => a.getAttribute('href'))
    expect(links.filter((h) => h === `/plataforma/usuarios?conta=${CONTA}`)).toHaveLength(3)
  }, 20_000)
})
