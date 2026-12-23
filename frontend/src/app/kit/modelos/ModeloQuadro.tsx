// Modelo de tela: quadro por etapa. Base real: modules/pedidos (Pedidos.tsx e ColunaKanban.tsx).
// Quadro, cozinha e conversas têm desenho próprio: não usam o <Pagina>.
import { useState } from 'react'
import { Badge, Button, Card, cn, SegmentedControl } from '@/shared/ui'

type Etapa = 'novo' | 'preparo' | 'pronto'
const ETAPAS: ReadonlyArray<{ value: Etapa; label: string }> = [
  { value: 'novo', label: 'Novos' },
  { value: 'preparo', label: 'Em preparo' },
  { value: 'pronto', label: 'Prontos' },
]
const CARTOES = [
  { id: 'A12', cliente: 'Marina', etapa: 'novo' as Etapa },
  { id: 'A11', cliente: 'Rui', etapa: 'preparo' as Etapa },
]

export function ModeloQuadro() {
  const [ativa, setAtiva] = useState<Etapa>('novo')
  return (
    <div>
      <header className="border-b border-linha pb-4">
        <h1 className="text-2xl text-salvia md:text-3xl">Pedidos</h1>
      </header>
      {/* A medida é a largura do bloco (@container), não a da tela: há menu lateral. */}
      <div className="@container mt-4">
        <SegmentedControl ariaLabel="Etapa" value={ativa} onChange={setAtiva} options={ETAPAS} preencher className="mb-3 @3xl:hidden" />
        <div className="grid gap-3 @3xl:grid-cols-3">
          {ETAPAS.map((e) => {
            const itens = CARTOES.filter((c) => c.etapa === e.value)
            return (
              <section key={e.value} aria-label={e.label} className={cn('min-w-0 flex-col gap-2.5 rounded-card border border-linha bg-papel-2 p-2.5 @3xl:flex', ativa === e.value ? 'flex' : 'hidden')}>
                <h2 className="hidden font-sans text-base font-bold @3xl:block">
                  {e.label} <Badge>{itens.length}</Badge>
                </h2>
                {itens.length === 0 && <p className="rounded-card border border-dashed border-linha px-2 py-7 text-center text-sm text-tinta-2">Nenhum pedido aqui</p>}
                {itens.map((c) => (
                  <Card key={c.id} className="flex flex-col gap-2 p-3">
                    <p className="text-sm font-bold text-tinta">{c.id} · {c.cliente}</p>
                    <Button variante="secondary">Ver pedido</Button>
                  </Card>
                ))}
              </section>
            )
          })}
        </div>
      </div>
    </div>
  )
}
