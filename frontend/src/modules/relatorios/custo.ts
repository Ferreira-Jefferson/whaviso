// Custo e lucro nas vendas: o texto de cada célula nasce aqui, para a tela, o CSV e o teste dizerem o mesmo.
// Custo vem da ficha técnica. Sem ficha, a tela diz "sem custo cadastrado": nunca mostra lucro falso.
import { formatarCentavos } from '@/shared/format'

export interface CustoLinha {
  custo_centavos: number | null
  lucro_centavos: number | null
  quantidade_sem_custo: number
}

export const SEM_CUSTO = 'sem custo cadastrado'

export function textoCusto(l: CustoLinha): string {
  return l.custo_centavos === null ? SEM_CUSTO : formatarCentavos(l.custo_centavos)
}

export function textoLucro(l: CustoLinha): string {
  return l.lucro_centavos === null ? SEM_CUSTO : formatarCentavos(l.lucro_centavos)
}

/** Aviso quando só parte das unidades tem custo: o lucro vale só para essas unidades. */
export function avisoParcial(l: CustoLinha): string | null {
  if (l.custo_centavos === null || l.quantidade_sem_custo === 0) return null
  const n = l.quantidade_sem_custo
  return `${n} ${n === 1 ? 'unidade sem custo cadastrado ficou' : 'unidades sem custo cadastrado ficaram'} fora do custo e do lucro`
}
