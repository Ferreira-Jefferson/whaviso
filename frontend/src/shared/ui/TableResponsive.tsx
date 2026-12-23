// TableResponsive: tabela quando o bloco é largo, cards empilhados quando é estreito,
// SEM scroll horizontal (plano seção 7). Genérico na linha.
//
// A troca segue a largura do PRÓPRIO bloco (container query), não a da tela: com menu lateral
// ou dentro de um quadro, o espaço é bem menor que a janela.
//
// Cada coluna define como renderizar a célula; no card o rótulo da coluna
// aparece ao lado do valor (exceto colunas marcadas como `principal`, que
// viram o título do card). Uma linha inteira pode ser clicável (onRowClick): o teclado entra
// por um botão na coluna `principal` (sem ela, na primeira coluna), que só deve ter texto.
import { Fragment, type ReactNode } from 'react'
import { cn } from './cn'

export interface ColunaTabela<L> {
  /** Chave estável da coluna. */
  chave: string
  /** Cabeçalho da coluna (desktop) e rótulo no card (mobile). */
  titulo: ReactNode
  /** Renderiza a célula para uma linha. */
  render: (linha: L) => ReactNode
  /** Coluna-título do card no mobile (sem rótulo). */
  principal?: boolean
  /** Esconde o rótulo no mobile (ex.: badge/ação que se explica). */
  ocultarRotuloMobile?: boolean
  /** Alinhamento do conteúdo na coluna (desktop). */
  alinhar?: 'esquerda' | 'direita' | 'centro'
}

interface TableResponsiveProps<L> {
  colunas: ReadonlyArray<ColunaTabela<L>>
  linhas: ReadonlyArray<L>
  chaveLinha: (linha: L) => string
  /** Torna a linha/card clicável. */
  onRowClick?: (linha: L) => void
  /** Rótulo acessível da tabela. */
  legenda: string
}

/**
 * @peca TableResponsive
 * @use Lista em colunas que vira cartões quando o bloco é estreito.
 * @nao Lista de 1 ou 2 informações por linha: lista com Card.
 * @exemplo <TableResponsive legenda="Clientes" colunas={colunas} linhas={linhas} chaveLinha={(l) => l.id} />
 */
export function TableResponsive<L>({
  colunas,
  linhas,
  chaveLinha,
  onRowClick,
  legenda,
}: TableResponsiveProps<L>) {
  const clicavel = Boolean(onRowClick)
  const colunaDoBotao = (colunas.find((c) => c.principal) ?? colunas[0])?.chave
  // Mais colunas pedem mais largura antes de virar tabela. Classes inteiras para o Tailwind achar.
  const corte =
    colunas.length <= 4
      ? { tabela: '@xl:table', cards: '@xl:hidden' }
      : colunas.length <= 5
        ? { tabela: '@3xl:table', cards: '@3xl:hidden' }
        : { tabela: '@4xl:table', cards: '@4xl:hidden' }

  return (
    <div className="@container w-full min-w-0">
      {/* Bloco largo: tabela */}
      <table className={cn('hidden w-full border-collapse text-sm', corte.tabela)}>
        <caption className="sr-only">{legenda}</caption>
        <thead>
          <tr className="border-b border-linha text-left text-xs uppercase tracking-wide text-tinta-2">
            {colunas.map((c) => (
              <th
                key={c.chave}
                scope="col"
                className={cn(
                  'px-3 py-2 font-medium',
                  c.alinhar === 'direita' && 'text-right',
                  c.alinhar === 'centro' && 'text-center',
                )}
              >
                {c.titulo}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {linhas.map((linha) => (
            <tr
              key={chaveLinha(linha)}
              onClick={onRowClick ? () => onRowClick(linha) : undefined}
              className={cn(
                'border-b border-linha last:border-0',
                clicavel && 'cursor-pointer transition-colors hover:bg-papel-2',
              )}
            >
              {colunas.map((c) => (
                <td
                  key={c.chave}
                  className={cn(
                    'px-3 py-3 text-tinta',
                    c.alinhar === 'direita' && 'text-right',
                    c.alinhar === 'centro' && 'text-center',
                  )}
                >
                  {onRowClick && c.chave === colunaDoBotao ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        // Sem parar aqui, o clique também subiria para a linha e abriria duas vezes.
                        e.stopPropagation()
                        onRowClick(linha)
                      }}
                      className={cn(
                        'block w-full cursor-pointer rounded-input',
                        c.alinhar === 'direita' ? 'text-right' : 'text-left',
                        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-salvia',
                      )}
                    >
                      {c.render(linha)}
                    </button>
                  ) : (
                    c.render(linha)
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      {/* Bloco estreito: cards */}
      <ul className={cn('flex flex-col gap-3', corte.cards)}>
        {linhas.map((linha) => {
          // Card clicavel: o botao fica SO na coluna principal e se estica sobre o card (after:inset-0).
          // Assim nao existe <button> dentro de <button>: controles das outras colunas (ex.: Switch)
          // ficam acima da camada (relative) e funcionam sem abrir a linha.
          const conteudo = (
            <Fragment>
              {colunas.map((c) =>
                c.principal ? (
                  onRowClick ? (
                    <button
                      key={c.chave}
                      type="button"
                      onClick={() => onRowClick(linha)}
                      className="block w-full rounded-card text-left text-base text-tinta after:absolute after:inset-0 after:rounded-card after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-salvia"
                    >
                      {c.render(linha)}
                    </button>
                  ) : (
                    <div key={c.chave} className="text-base text-tinta">
                      {c.render(linha)}
                    </div>
                  )
                ) : (
                  <div
                    key={c.chave}
                    className="relative flex items-center justify-between gap-3 text-sm"
                  >
                    {!c.ocultarRotuloMobile && (
                      <span className="text-tinta-2">{c.titulo}</span>
                    )}
                    <span
                      className={cn(
                        'text-tinta',
                        c.ocultarRotuloMobile && 'ml-auto',
                      )}
                    >
                      {c.render(linha)}
                    </span>
                  </div>
                ),
              )}
            </Fragment>
          )
          return (
            <li key={chaveLinha(linha)}>
              {onRowClick ? (
                <div className="relative flex w-full flex-col gap-2 rounded-card border border-linha bg-cartao p-4 text-left transition-colors hover:bg-papel-2">
                  {conteudo}
                </div>
              ) : (
                <div className="flex flex-col gap-2 rounded-card border border-linha bg-cartao p-4">
                  {conteudo}
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
