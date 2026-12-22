import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PainelConversa } from './PainelConversa'

const detalhe = {
  id: 'c1',
  status: 'ia',
  tem_atendente: false,
  atendido_por_mim: false,
  janela_aberta: true,
  cliente: { nome: 'Ana Paula', rotulo: 'Ana Paula' },
  cliente_suspeito: false,
  pedido_ligado: { codigo: 'MC-261220-002' },
  numero_whatsapp: { status: 'conectado' },
  atualizado_em: null,
}

vi.mock('../api', () => ({
  useConversa: () => ({ data: detalhe, isPending: false }),
  useMensagens: () => ({ data: { pages: [] }, isPending: false, isError: false, isSuccess: true, hasNextPage: false }),
  mensagensEmOrdem: () => [],
  useEnviarMensagem: () => ({ mutate: vi.fn(), isPending: false }),
  useEncerrar: () => ({ mutate: vi.fn(), isPending: false }),
  useDevolver: () => ({ mutate: vi.fn(), isPending: false }),
}))
vi.mock('@/shared/realtime', () => ({ useRealtime: () => undefined }))
vi.mock('@/shared/ui', async (orig) => ({
  ...(await orig<object>()),
  useToast: () => ({ mostrarToast: vi.fn() }),
}))

describe('conversa no celular (cida-r14-002)', () => {
  it('o painel pode encolher e o cabeçalho quebra linha em vez de espremer o texto', () => {
    render(<PainelConversa conversaId="c1" aoVoltar={() => {}} />)
    const painel = screen.getByRole('region', { name: 'Conversa' })
    expect(painel.className).toContain('min-w-0')
    const cabecalho = painel.querySelector('header')!
    expect(cabecalho.className).toContain('flex-wrap')
    // Sem botão "Assumir": o 1º envio assume, e a caixa já aparece com o aviso.
    expect(screen.queryByText('Assumir atendimento')).toBeNull()
    expect(screen.getByLabelText('Mensagem para o cliente')).toBeTruthy()
    expect(screen.getByText(/Ao enviar, você assume o atendimento/)).toBeTruthy()
  })
})
