// Telefone protegido: mascarado por padrão; "Mostrar número" busca o claro, "Ocultar" volta ao mascarado.
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/shared/api_client'
import { TelefoneRevelavel } from './TelefoneRevelavel'

afterEach(cleanup)

describe('TelefoneRevelavel', () => {
  it('mostra o mascarado, revela o número inteiro ao tocar e oculta de novo', async () => {
    const aoRevelar = vi.fn(async () => '+5511966660000')
    render(<TelefoneRevelavel mascarado="+55 ** *****-0000" aoRevelar={aoRevelar} />)
    expect(screen.getByText('+55 ** *****-0000')).toBeTruthy()
    expect(aoRevelar).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: /Mostrar número/ }))
    await waitFor(() => expect(screen.getByText('+5511966660000')).toBeTruthy())
    expect(aoRevelar).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: /Ocultar/ }))
    expect(screen.queryByText('+5511966660000')).toBeNull()
    expect(screen.getByText('+55 ** *****-0000')).toBeTruthy()
  })

  it('sem permissão (403), explica quem pode ver e mantém o mascarado', async () => {
    const aoRevelar = vi.fn(async () => {
      throw new ApiError('permissao_negada', 'x', 403)
    })
    render(<TelefoneRevelavel mascarado="+55 ** *****-0000" aoRevelar={aoRevelar} />)
    fireEvent.click(screen.getByRole('button', { name: /Mostrar número/ }))
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Só o dono e a gerente'))
    expect(screen.getByText('+55 ** *****-0000')).toBeTruthy()
  })

  it('limite de revelações (429) diz que o limite foi atingido e quando tentar de novo (marcos-r12-003)', async () => {
    const aoRevelar = vi.fn(async () => {
      throw new ApiError('limite_requisicoes', 'x', 429, 42)
    })
    render(<TelefoneRevelavel mascarado="+55 ** *****-0000" aoRevelar={aoRevelar} />)
    fireEvent.click(screen.getByRole('button', { name: /Mostrar número/ }))
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('atingiu o limite'))
    expect(screen.getByRole('alert').textContent).toContain('em 42 segundos')
  })

  it('avisa que o acesso fica registrado', () => {
    render(<TelefoneRevelavel mascarado="+55 ** *****-0000" aoRevelar={async () => ''} />)
    expect(screen.getByText('Este acesso fica registrado.')).toBeTruthy()
  })

  it('cargo sem permissão de revelar (joana-r8v-21): só o mascarado, sem botão', () => {
    render(<TelefoneRevelavel mascarado="+55 ** *****-0000" aoRevelar={async () => ''} podeRevelar={false} />)
    expect(screen.getByText('+55 ** *****-0000')).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('usa a mensagem de 403 do chamador (console)', async () => {
    const aoRevelar = vi.fn(async () => {
      throw new ApiError('permissao_negada', 'x', 403)
    })
    render(<TelefoneRevelavel mascarado="+55 ** *****-0000" aoRevelar={aoRevelar} mensagemSemPermissao="Sem permissão para ver o número inteiro." />)
    fireEvent.click(screen.getByRole('button', { name: /Mostrar número/ }))
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Sem permissão para ver'))
  })

  it('sem telefone cadastrado, diz que não foi informado e não oferece o botão', () => {
    render(<TelefoneRevelavel mascarado={null} aoRevelar={async () => ''} />)
    expect(screen.getByText('Telefone não informado')).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
  })
})
