// Página placeholder genérica da Fase 0: "em construção".
// As telas de negócio chegam nas fases 1-7; aqui só comprovamos a navegação.
import { Card } from './Card'
import { Pagina } from './Pagina'

/**
 * @peca Placeholder
 * @use Rota que ainda não tem tela.
 * @nao Lista vazia: EmptyState.
 * @exemplo <Placeholder titulo="Relatórios" />
 */
export function Placeholder({ titulo, nota }: { titulo: string; nota?: string }) {
  return (
    <Pagina titulo={titulo} descricao="Em construção (Fase 0: fundação)." className="animate-rise">
      <Card>
        <p className="text-sm text-tinta-2">
          {nota ??
            'Esta tela ainda não tem comportamento. A fundação está rodando e a navegação funciona.'}
        </p>
      </Card>
    </Pagina>
  )
}
