// Modelo de tela: painel de números. Base real: modules/dashboard/pages/Dashboard.tsx.
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ShoppingBag, Wallet } from 'lucide-react'
import { Card, ErrorState, GraficoBarras, Pagina, SectionHeader, SeletorPeriodo, StatCard } from '@/shared/ui'

const PERIODOS = [
  { dias: 7, rotulo: '7 dias' },
  { dias: 30, rotulo: '30 dias' },
]

// No módulo real: apiClient.get com o período. Valor null = o cargo não pode ver o número.
async function buscar(dias: number) {
  return {
    pedidos: dias * 6,
    faturamento_centavos: dias * 41250,
    origens: [
      { rotulo: 'WhatsApp', valor: dias * 4 },
      { rotulo: 'Balcão', valor: dias * 2 },
    ],
  }
}

export function ModeloPainel() {
  const [dias, setDias] = useState(7)
  const painel = useQuery({ queryKey: ['kit', 'painel', dias], queryFn: () => buscar(dias) })
  const d = painel.data

  return (
    <Pagina titulo="Resumo" descricao="Números do período." acoes={<SeletorPeriodo dias={dias} onChange={setDias} opcoes={PERIODOS} />}>
      {painel.isError ? (
        <ErrorState aoTentarDeNovo={() => void painel.refetch()} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            {/* carregando={isPending}: o quadro mostra o esqueleto sem sumir da grade. */}
            <StatCard rotulo="Faturamento" destaque tom="folha" iconeEmChip icone={<Wallet className="size-4" aria-hidden />} centavos={d?.faturamento_centavos} carregando={painel.isPending} />
            <StatCard rotulo="Pedidos" iconeEmChip icone={<ShoppingBag className="size-4" aria-hidden />} valor={d?.pedidos} carregando={painel.isPending} />
          </div>
          <Card className="mt-6 flex flex-col gap-4">
            <SectionHeader titulo="Por origem" />
            <GraficoBarras dados={d?.origens ?? []} vazio="Nenhum pedido neste período." />
          </Card>
        </>
      )}
    </Pagina>
  )
}
