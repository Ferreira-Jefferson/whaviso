// CEP com 8 dígitos preenche rua, bairro, cidade e UF; falha deixa os campos livres.
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const buscar = vi.fn()
vi.mock('@/shared/cep', async (orig) => ({ ...(await orig<typeof import('@/shared/cep')>()), buscarCep: (...a: unknown[]) => buscar(...a) }))

import { EditorEndereco } from './EditorEndereco'
import { ENDERECO_VAZIO, type EnderecoForm } from '../campos'

function Host({ inicial = ENDERECO_VAZIO }: { inicial?: EnderecoForm }) {
  const [v, setV] = useState(inicial)
  return <EditorEndereco valor={v} onChange={setV} />
}

afterEach(() => {
  cleanup()
  buscar.mockReset()
})

describe('EditorEndereco: CEP', () => {
  it('preenche rua, bairro, cidade e UF ao completar 8 dígitos e deixa o número livre', async () => {
    buscar.mockResolvedValue({ logradouro: 'Avenida Paulista', bairro: 'Bela Vista', cidade: 'São Paulo', uf: 'SP' })
    render(<Host />)
    fireEvent.change(screen.getByLabelText('CEP'), { target: { value: '01310100' } })
    await waitFor(() => expect((screen.getByLabelText('Rua') as HTMLInputElement).value).toBe('Avenida Paulista'))
    expect((screen.getByLabelText('Bairro') as HTMLInputElement).value).toBe('Bela Vista')
    expect((screen.getByLabelText('Cidade') as HTMLInputElement).value).toBe('São Paulo')
    expect((screen.getByLabelText('UF') as HTMLInputElement).value).toBe('SP')
    expect((screen.getByLabelText('Número') as HTMLInputElement).value).toBe('')
    expect(buscar).toHaveBeenCalledTimes(1)
    expect(buscar.mock.calls[0]![0]).toBe('01310100')
  })

  it('não consulta com menos de 8 dígitos', () => {
    render(<Host />)
    fireEvent.change(screen.getByLabelText('CEP'), { target: { value: '0131010' } })
    expect(buscar).not.toHaveBeenCalled()
  })

  it('CEP inexistente avisa e mantém o que o dono digitou', async () => {
    buscar.mockResolvedValue(null)
    render(<Host inicial={{ ...ENDERECO_VAZIO, logradouro: 'Rua do dono' }} />)
    fireEvent.change(screen.getByLabelText('CEP'), { target: { value: '99999999' } })
    await waitFor(() => expect(screen.getByText(/CEP não encontrado/)).toBeTruthy())
    expect((screen.getByLabelText('Rua') as HTMLInputElement).value).toBe('Rua do dono')
  })

  it('serviço fora do ar avisa e os campos seguem livres', async () => {
    buscar.mockRejectedValue(new Error('x'))
    render(<Host />)
    fireEvent.change(screen.getByLabelText('CEP'), { target: { value: '01310100' } })
    await waitFor(() => expect(screen.getByText(/Não foi possível buscar o CEP/)).toBeTruthy())
    fireEvent.change(screen.getByLabelText('Rua'), { target: { value: 'Digitada' } })
    expect((screen.getByLabelText('Rua') as HTMLInputElement).value).toBe('Digitada')
  })

  it('CEP geral sem rua não apaga a rua digitada', async () => {
    buscar.mockResolvedValue({ logradouro: '', bairro: '', cidade: 'Campinas', uf: 'SP' })
    render(<Host inicial={{ ...ENDERECO_VAZIO, logradouro: 'Rua X' }} />)
    fireEvent.change(screen.getByLabelText('CEP'), { target: { value: '13000000' } })
    await waitFor(() => expect((screen.getByLabelText('Cidade') as HTMLInputElement).value).toBe('Campinas'))
    expect((screen.getByLabelText('Rua') as HTMLInputElement).value).toBe('Rua X')
  })

  it('CEP que já veio salvo com a loja não consulta nem sobrescreve o endereço', () => {
    render(<Host inicial={{ ...ENDERECO_VAZIO, cep: '01310100', logradouro: 'Rua gravada' }} />)
    expect(buscar).not.toHaveBeenCalled()
    expect((screen.getByLabelText('Rua') as HTMLInputElement).value).toBe('Rua gravada')
  })
})
