import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Pagina } from './Pagina';

describe('Pagina', () => {
  it('mostra título, descrição, ações e conteúdo', () => {
    render(
      <Pagina titulo="Estoque" descricao="Seus insumos." acoes={<button type="button">Novo</button>}>
        <p>conteúdo</p>
      </Pagina>,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Estoque' })).toBeInTheDocument();
    expect(screen.getByText('Seus insumos.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Novo' })).toBeInTheDocument();
    expect(screen.getByText('conteúdo')).toBeInTheDocument();
  });

  it('põe o que vem antes acima do cabeçalho', () => {
    render(<Pagina titulo="Fluxo" antes={<button type="button">Voltar</button>} />);
    const voltar = screen.getByRole('button', { name: 'Voltar' });
    const titulo = screen.getByRole('heading', { level: 1 });
    expect(voltar.compareDocumentPosition(titulo) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
