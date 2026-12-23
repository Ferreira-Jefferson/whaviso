// Série mensal sobre o GraficoColunas, com o texto de período vazio. O último mês (o mais recente)
// fica em cor cheia e os anteriores mais suaves. A tabela abaixo na página repete os números.
import { GraficoColunas } from '@/shared/ui'

export interface PontoSerie {
  rotulo: string
  valor: number
  /** Texto lido pelo leitor de tela e exibido no title. */
  descricao: string
}

export function GraficoSerie({ pontos, resumo }: { pontos: ReadonlyArray<PontoSerie>; resumo: string }) {
  if (!pontos.some((p) => p.valor > 0)) {
    return <p className="text-sm text-tinta-2">Sem valores no período.</p>
  }
  const ultimo = pontos[pontos.length - 1] as PontoSerie
  return (
    <GraficoColunas
      resumo={`${resumo}. ${ultimo.descricao}`}
      passo={Math.ceil(pontos.length / 6)}
      dados={pontos.map((p) => ({
        chave: p.rotulo,
        rotulo: p.rotulo,
        valor: p.valor,
        dica: p.descricao,
        destaque: p === ultimo,
      }))}
    />
  )
}
