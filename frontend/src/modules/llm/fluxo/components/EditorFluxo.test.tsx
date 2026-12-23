import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { FluxoGrafo } from '@/shared/contracts/_generated/fluxo'

const grafo: FluxoGrafo = {
  inicial: 'saudacao',
  nodes: [
    { id: 'saudacao', tipo: 'saudacao', config: {}, posicao: { x: 0, y: 0 } },
    { id: 'pedir_categoria', tipo: 'pedir_categoria', config: {}, posicao: { x: 220, y: 0 } },
  ],
  transicoes: [],
} as unknown as FluxoGrafo

const mutacao = { isPending: false, mutateAsync: vi.fn() }
const validar = {
  isPending: false,
  mutateAsync: vi.fn().mockResolvedValue({
    valido: false,
    erros: [{ codigo: 'node_inalcancavel', mensagem: 'Etapa solta.', node_id: 'pedir_categoria' }],
    avisos: [],
  }),
}

vi.mock('../api', () => ({
  useFluxo: () => ({
    isPending: false,
    isError: false,
    data: { id: 'f1', nome: 'Padrão', ativo: false, rascunho: null, publicada: { versao: 1, grafo } },
  }),
  useSalvarRascunho: () => ({ isPending: false, mutateAsync: vi.fn().mockResolvedValue({ rascunho: null }) }),
  useValidarRascunho: () => validar,
  usePublicarFluxo: () => mutacao,
  useAtivarFluxo: () => mutacao,
  useRestaurarVersao: () => mutacao,
}))

vi.mock('../canvas/FluxoCanvas', () => ({
  FluxoCanvas: (props: { onSelecionar: (id: string | null) => void; onMover?: unknown; podeEditar?: unknown }) => (
    <div>
      <span>canvas {props.onMover === undefined && props.podeEditar === undefined ? 'sem edição' : 'com edição'}</span>
      <button type="button" onClick={() => props.onSelecionar('pedir_categoria')}>
        tocar etapa
      </button>
    </div>
  ),
}))

vi.mock('./DialogVersoes', () => ({ DialogVersoes: () => null }))

import { EditorFluxo } from './EditorFluxo'
import { ToastProvider } from '@/shared/ui'

Element.prototype.scrollIntoView = vi.fn()

function abrir() {
  return render(
    <ToastProvider>
      <EditorFluxo fluxoId="f1" catalogo={[]} onVoltar={() => undefined} />
    </ToastProvider>,
  )
}

describe('mapa do fluxo só leitura', () => {
  it('abre na lista de etapas, não no mapa', () => {
    abrir()
    expect(screen.queryByText(/canvas/)).toBeNull()
    expect(document.getElementById('node-saudacao')).not.toBeNull()
  })

  it('o mapa não recebe edição e não mostra painel de configuração', () => {
    abrir()
    fireEvent.click(screen.getByText('Mapa (só leitura)'))
    expect(screen.getByText('canvas sem edição')).toBeTruthy()
    expect(screen.queryByText(/Arraste as/)).toBeNull()
  })

  it('tocar numa etapa do mapa volta à lista com a etapa aberta', () => {
    abrir()
    fireEvent.click(screen.getByText('Mapa (só leitura)'))
    fireEvent.click(screen.getByText('tocar etapa'))
    expect(screen.queryByText(/canvas/)).toBeNull()
    const cartao = document.getElementById('node-pedir_categoria')!
    expect(cartao.querySelector('button')?.getAttribute('aria-expanded')).toBe('true')
  })

  it('"Ver etapa" abre o cartão que já está na lista, também depois de fechado', async () => {
    abrir()
    fireEvent.click(screen.getByRole('button', { name: 'Validar' }))
    const ver = await screen.findByRole('button', { name: 'Ver etapa' })
    const cabecalho = document.getElementById('node-pedir_categoria')!.querySelector('button')!
    for (let vez = 0; vez < 2; vez++) {
      fireEvent.click(ver)
      expect(cabecalho.getAttribute('aria-expanded')).toBe('true')
      expect(document.activeElement).toBe(cabecalho)
      fireEvent.click(cabecalho)
      expect(cabecalho.getAttribute('aria-expanded')).toBe('false')
    }
  })
})
