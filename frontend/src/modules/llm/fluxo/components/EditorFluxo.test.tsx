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

vi.mock('../api', () => ({
  useFluxo: () => ({
    isPending: false,
    isError: false,
    data: { id: 'f1', nome: 'Padrão', ativo: false, rascunho: null, publicada: { versao: 1, grafo } },
  }),
  useSalvarRascunho: () => mutacao,
  useValidarRascunho: () => mutacao,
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
})
