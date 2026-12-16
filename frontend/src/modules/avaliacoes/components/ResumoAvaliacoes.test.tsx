import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ResumoAvaliacoes } from './ResumoAvaliacoes'

describe('ResumoAvaliacoes', () => {
  it('a nota 1 fala "1 estrela" no singular e as outras no plural', () => {
    render(
      <ResumoAvaliacoes
        carregando={false}
        notaAtiva={null}
        aoEscolher={() => {}}
        resumo={{ media: 4, total: 2, distribuicao: { '1': 0, '2': 0, '3': 0, '4': 1, '5': 1 } }}
      />,
    )
    expect(screen.getByRole('button', { name: /^1 estrela: 0 avaliações/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: /^5 estrelas: 1 avaliação / })).toBeTruthy()
  })
})
