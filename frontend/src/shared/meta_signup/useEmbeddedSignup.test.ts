// A conexão pela Meta termina sempre: SDK que não carrega, config ausente ou cancelamento.
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

async function carregarHook() {
  vi.resetModules()
  vi.stubEnv('VITE_META_APP_ID', '123')
  vi.stubEnv('VITE_META_CONFIG_ID', '456')
  vi.stubEnv('VITE_META_GRAPH_VERSION', 'v21.0')
  return import('./useEmbeddedSignup')
}

describe('useEmbeddedSignup', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    document.getElementById('facebook-jssdk')?.remove()
    delete (window as { FB?: unknown }).FB
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllEnvs()
  })

  it('sem configuração, rejeita na hora com mensagem para o passo a passo manual', async () => {
    vi.resetModules()
    vi.stubEnv('VITE_META_APP_ID', '')
    const { useEmbeddedSignup } = await import('./useEmbeddedSignup')
    const { result } = renderHook(() => useEmbeddedSignup())
    await expect(result.current.lancar()).rejects.toThrow(/passo a passo manual/)
    expect(result.current.carregando).toBe(false)
  })

  it('SDK que nunca carrega: após o limite sai de "carregando" com mensagem clara', async () => {
    const { useEmbeddedSignup, MSG_SDK_FALHOU } = await carregarHook()
    const { result } = renderHook(() => useEmbeddedSignup())
    let erro: unknown
    const p = result.current.lancar().catch((e: unknown) => (erro = e))
    await act(async () => {
      await vi.advanceTimersByTimeAsync(15_001)
    })
    await p
    expect((erro as Error).message).toBe(MSG_SDK_FALHOU)
    expect(result.current.carregando).toBe(false)
  })

  it('cancelar() interrompe a espera e libera o estado', async () => {
    const { useEmbeddedSignup, ConexaoCanceladaError } = await carregarHook()
    const { result } = renderHook(() => useEmbeddedSignup())
    let erro: unknown
    const p = result.current.lancar().catch((e: unknown) => (erro = e))
    await act(async () => {
      result.current.cancelar()
      await p
    })
    expect(erro).toBeInstanceOf(ConexaoCanceladaError)
    expect(result.current.carregando).toBe(false)
  })

  it('janela que não abre: em 20 s para de carregar e avisa (patricia-r7v-13)', async () => {
    ;(window as { FB?: unknown }).FB = { init: () => undefined, login: () => undefined }
    const { useEmbeddedSignup, MSG_JANELA_NAO_ABRIU } = await carregarHook()
    const { result } = renderHook(() => useEmbeddedSignup())
    let erro: unknown
    const p = result.current.lancar().catch((e: unknown) => (erro = e))
    await act(async () => {
      await vi.advanceTimersByTimeAsync(20_001)
    })
    await p
    expect((erro as Error).message).toBe(MSG_JANELA_NAO_ABRIU)
    expect(result.current.carregando).toBe(false)
  })

  it('janela que abriu (a página perde o foco): não dispara o aviso de 20 s', async () => {
    ;(window as { FB?: unknown }).FB = { init: () => undefined, login: () => undefined }
    const { useEmbeddedSignup } = await carregarHook()
    const { result } = renderHook(() => useEmbeddedSignup())
    let erro: unknown
    void result.current.lancar().catch((e: unknown) => (erro = e))
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1_000)
      window.dispatchEvent(new Event('blur'))
      await vi.advanceTimersByTimeAsync(30_000)
    })
    expect(erro).toBeUndefined()
    expect(result.current.carregando).toBe(true)
    await act(async () => {
      result.current.cancelar()
    })
  })

  it('cancelar() fecha o popup da Meta que o app abriu (patricia-r10-p3-cancelar-meta)', async () => {
    const popup = { closed: false, close: vi.fn() }
    const abrirReal = window.open
    const abrir = vi.fn(() => popup as unknown as Window)
    window.open = abrir as unknown as typeof window.open
    ;(window as { FB?: unknown }).FB = {
      init: () => undefined,
      login: () => {
        window.open('https://www.facebook.com/dialog/oauth?redirect_uri=x')
      },
    }
    const { useEmbeddedSignup, ConexaoCanceladaError } = await carregarHook()
    const { result } = renderHook(() => useEmbeddedSignup())
    let erro: unknown
    const p = result.current.lancar().catch((e: unknown) => (erro = e))
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1_000)
      result.current.cancelar()
      await p
    })
    expect(erro).toBeInstanceOf(ConexaoCanceladaError)
    expect(abrir).toHaveBeenCalled()
    expect(popup.close).toHaveBeenCalledTimes(1)
    window.open = abrirReal
  })

  it('popup fechado à mão sem resposta da Meta: em poucos segundos para de carregar e avisa', async () => {
    const popup = { closed: false, close: vi.fn() }
    const abrirReal = window.open
    window.open = vi.fn(() => popup as unknown as Window) as unknown as typeof window.open
    ;(window as { FB?: unknown }).FB = {
      init: () => undefined,
      login: () => {
        window.open('https://www.facebook.com/dialog/oauth?redirect_uri=x')
      },
    }
    const { useEmbeddedSignup, MSG_JANELA_FECHADA } = await carregarHook()
    const { result } = renderHook(() => useEmbeddedSignup())
    let erro: unknown
    const p = result.current.lancar().catch((e: unknown) => (erro = e))
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1_000)
      window.dispatchEvent(new Event('blur'))
      await vi.advanceTimersByTimeAsync(5_000)
    })
    expect(erro).toBeUndefined()
    expect(result.current.carregando).toBe(true)
    popup.closed = true
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_000)
      await p
    })
    expect((erro as Error).message).toBe(MSG_JANELA_FECHADA)
    expect(result.current.carregando).toBe(false)
    window.open = abrirReal
  })
})
