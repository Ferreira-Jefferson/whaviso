import { formatarData } from '@/shared/format'

// Formatacao local do painel. Razao 0..1 -> percentual; `null` = sem base (nunca "0%" falso).
export function percentual(razao: number | null): string {
  if (razao === null) return 'Sem base'
  return `${(razao * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

/** 'YYYY-MM' -> 'mmm/aa' (mes de referencia America/Sao_Paulo; sem conversao de fuso). */
export function mesCurto(mes: string): string {
  const [ano, m] = mes.split('-')
  const nome = MESES[Number(m) - 1] ?? m
  return `${nome}/${(ano ?? '').slice(2)}`
}

/** 'YYYY-MM' -> 'mmm de aaaa'. */
export function mesLongo(mes: string): string {
  const [ano, m] = mes.split('-')
  return `${MESES[Number(m) - 1] ?? m} de ${ano}`
}

/** Prefixo com o nome da conta, omitido quando repete o nome da loja (helena-r10-p3-cadastro-incompleto). */
export function comConta(conta: string, loja: string): string {
  return conta === loja ? '' : `${conta} · `
}

/** Dias inteiros até o fim do trial (negativo = já passou do prazo). */
export function diasAte(iso: string): number {
  return Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000)
}

export function textoTrial(iso: string): string {
  const d = diasAte(iso)
  if (d < 0) return `venceu em ${formatarData(iso)}`
  if (d === 0) return 'vence hoje'
  return d === 1 ? 'vence em 1 dia' : `vence em ${d} dias`
}
