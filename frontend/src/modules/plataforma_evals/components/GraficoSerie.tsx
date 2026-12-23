// Progressão de uma métrica 0..1 ao longo das execuções, sobre o GraficoColunas. A escala fica em
// 0..100% porque o GraficoColunas nunca usa teto menor que 1 (o score é uma razão, não um total).
// A tabela ao lado repete os números.
import { GraficoColunas } from '@/shared/ui'

export interface PontoSerie {
  chave: string
  rotulo: string
  /** Razao 0..1; `null` = sem dado (barra vazia). */
  valor: number | null
  descricao: string
}

export function GraficoSerie({
  pontos,
  resumo,
  cor,
}: {
  pontos: ReadonlyArray<PontoSerie>
  /** Nome acessível do gráfico. */
  resumo: string
  cor?: string
}) {
  if (pontos.length === 0) return <p className="text-sm text-tinta-2">Sem execuções concluídas.</p>
  const ultimo = pontos[pontos.length - 1] as PontoSerie
  return (
    <GraficoColunas
      resumo={`${resumo}. ${ultimo.descricao}`}
      cor={cor}
      passo={Math.ceil(pontos.length / 6)}
      dados={pontos.map((p) => ({
        chave: p.chave,
        rotulo: p.rotulo,
        valor: Math.min(1, Math.max(0, p.valor ?? 0)),
        dica: p.descricao,
        destaque: p === ultimo,
      }))}
    />
  )
}
