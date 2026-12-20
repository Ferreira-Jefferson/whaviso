// Formulário da loja: rótulo limpo, Esc/Cancelar pedem confirmação quando há dado digitado.
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router'

vi.mock('@/shared/supabase', () => ({
  getSession: async () => ({ access_token: 'tok-1', user: { id: 'user-1' } }),
  onAuthStateChange: () => () => undefined,
  getAccessToken: async () => 'tok-1',
  renovarSessao: async () => 'tok-2',
  signOut: vi.fn(async () => undefined),
}))

import { AuthProvider } from '@/shared/auth'
import { TenantProvider } from '@/shared/tenant'
import { ToastProvider } from '@/shared/ui'
import { criarQueryClient } from '@/app/query_client'
import { FormularioLoja } from './FormularioLoja'

function montar(onFechar: () => void, loja: Parameters<typeof FormularioLoja>[0]['loja'] = null) {
  return render(
    <QueryClientProvider client={criarQueryClient()}>
      <AuthProvider>
        <TenantProvider>
          <ToastProvider>
            <MemoryRouter>
              <FormularioLoja loja={loja} onFechar={onFechar} />
            </MemoryRouter>
          </ToastProvider>
        </TenantProvider>
      </AuthProvider>
    </QueryClientProvider>,
  )
}

describe('FormularioLoja: descarte', () => {
  beforeEach(() => {
    localStorage.clear()
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.removeAttribute('open')
    }
    vi.stubGlobal('fetch', vi.fn(async () => new Response('[]', { status: 200 })))
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('o campo Nome tem o nome acessível "Nome da loja", sem "Sobre:"', async () => {
    montar(() => undefined)
    expect(await screen.findByLabelText('Nome da loja')).toBeTruthy()
  })

  it('sem nada digitado, Cancelar fecha direto', async () => {
    const onFechar = vi.fn()
    montar(onFechar)
    fireEvent.click(await screen.findByRole('button', { name: 'Cancelar' }))
    expect(onFechar).toHaveBeenCalledTimes(1)
  })

  it('com nome digitado, Esc pede confirmação e só descarta ao confirmar', async () => {
    const onFechar = vi.fn()
    montar(onFechar)
    fireEvent.change(await screen.findByLabelText('Nome da loja'), { target: { value: 'Cantina' } })
    const dialogo = document.querySelector('dialog') as HTMLDialogElement
    fireEvent(dialogo, new Event('cancel', { cancelable: true }))
    expect(onFechar).not.toHaveBeenCalled()
    expect(await screen.findByText('Descartar o que você digitou?')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Continuar editando' }))
    expect(onFechar).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Descartar' }))
    expect(onFechar).toHaveBeenCalledTimes(1)
  })

  it('kenji-r14-001: Continuar editando reabre o formulário que o Esc fechou, com o texto digitado', async () => {
    montar(() => undefined)
    const campo = (await screen.findByLabelText('Nome da loja')) as HTMLInputElement
    fireEvent.change(campo, { target: { value: 'Teste descarte' } })
    const dialogo = document.querySelector('dialog') as HTMLDialogElement
    // O Esc real fecha o <dialog> nativo antes do evento close chegar ao React.
    dialogo.removeAttribute('open')
    fireEvent(dialogo, new Event('close'))
    fireEvent.click(await screen.findByRole('button', { name: 'Continuar editando' }))
    expect(dialogo.hasAttribute('open')).toBe(true)
    expect(campo.value).toBe('Teste descarte')
  })

  it('patricia-r7v-14: editar sem mudar nada fecha direto, mesmo com espaço sobrando no nome salvo', async () => {
    const onFechar = vi.fn()
    const loja = { id: '11111111-1111-4111-8111-111111111111', nome: 'Fornada T17 ', sigla: 'FOR', endereco: null } as never
    montar(onFechar, loja)
    fireEvent.click(await screen.findByRole('button', { name: 'Fechar' }))
    expect(onFechar).toHaveBeenCalledTimes(1)
  })

  it('cida-r14: o interruptor Atende no salão manda atende_salao no PATCH e conta como alteração', async () => {
    const corpos: unknown[] = []
    const loja = { id: '11111111-1111-4111-8111-111111111111', nome: 'Fornada', sigla: 'FOR', endereco: null, atende_salao: false } as never
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method === 'PATCH') {
        corpos.push(JSON.parse(String(init.body)))
        return new Response(JSON.stringify({ ...(loja as object), atende_salao: true }), { status: 200 })
      }
      return new Response('[]', { status: 200 })
    }))
    const onFechar = vi.fn()
    montar(onFechar, loja)
    const chave = await screen.findByRole('switch', { name: 'Atende no salão (mesas)' })
    expect(chave.getAttribute('aria-checked')).toBe('false')
    fireEvent.click(chave)
    expect(chave.getAttribute('aria-checked')).toBe('true')
    // Mudou e não salvou: Fechar pergunta antes de descartar.
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }))
    expect(onFechar).not.toHaveBeenCalled()
    fireEvent.click(await screen.findByRole('button', { name: 'Continuar editando' }))
    fireEvent.click(screen.getByRole('button', { name: 'Salvar perfil' }))
    await waitFor(() => expect(corpos).toHaveLength(1))
    expect(corpos[0]).toMatchObject({ atende_salao: true })
  })

  it('numa loja nova o interruptor não aparece (só depois de criar)', async () => {
    montar(() => undefined)
    await screen.findByLabelText('Nome da loja')
    expect(screen.queryByRole('switch', { name: 'Atende no salão (mesas)' })).toBeNull()
  })

  it('as abas Entrega e Horários têm botão Fechar (marcos-r11-002)', async () => {
    const onFechar = vi.fn()
    montar(onFechar)
    for (const aba of ['Entrega', 'Horários']) {
      fireEvent.click(await screen.findByRole('tab', { name: aba }))
      fireEvent.click(screen.getByRole('button', { name: 'Fechar' }))
    }
    expect(onFechar).toHaveBeenCalledTimes(2)
  })
})
