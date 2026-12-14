import { describe, expect, it } from 'vitest'
import { ApiError } from './errors'
import { mensagemDeErro } from './mensagens'

describe('mensagemDeErro', () => {
  it('500 genérico vira orientação, nunca "Erro interno"', () => {
    const m = mensagemDeErro(new ApiError('erro_interno', 'Erro interno', 500), 'conectar o número')
    expect(m).not.toContain('Erro interno')
    expect(m).toContain('suporte')
  })
  it('configuracao_ausente mantém a mensagem da api', () => {
    const m = mensagemDeErro(new ApiError('configuracao_ausente', 'Fale com o suporte.', 503), 'conectar')
    expect(m).toBe('Fale com o suporte.')
  })
  it('erro de negócio da Meta mantém a mensagem da api', () => {
    expect(mensagemDeErro(new ApiError('meta_indisponivel', 'Gere outro código.', 502), 'x')).toBe('Gere outro código.')
  })
  it('falha de rede e erro desconhecido têm texto próprio', () => {
    expect(mensagemDeErro(new ApiError('rede', 'x', 0), 'x')).toContain('internet')
    expect(mensagemDeErro(new Error('boom'), 'conectar o número')).toContain('conectar o número')
  })
})
