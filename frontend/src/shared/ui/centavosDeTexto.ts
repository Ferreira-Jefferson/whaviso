// Conversão do texto digitado em reais para centavos (int) e aviso de valor suspeito. Usado só pelo MoneyInput.
import { brl } from '../format'

/** Reais inteiros aceitos: até 7 dígitos (R$ 9.999.999). O teto do contrato é R$ 10 milhões. */
const MAX_DIGITOS_REAIS = 7

/**
 * Texto digitado em reais para centavos (int), ou null se vazio. Aceita "100", "100,5", "1.234,56",
 * "12.50". Vírgula é o separador decimal; ponto só vale como decimal quando fecha o texto com 1 ou 2
 * dígitos e não há vírgula ("12.50"); nos demais casos é separador de milhar.
 */
export function centavosDeTexto(texto: string): number | null {
  const t = texto.replace(/[^\d.,]/g, '')
  if (!/\d/.test(t)) return null
  let inteiro: string
  let frac = ''
  // Com os dois separadores, o último é o decimal: "1,250.00" e "1.250,00" valem o mesmo.
  const ultimoPonto = t.lastIndexOf('.')
  const virgula = t.includes(',') && ultimoPonto > t.lastIndexOf(',') ? -1 : t.lastIndexOf(',')
  const pontoFinal = /^(.*)\.(\d{1,2})$/.exec(t)
  if (virgula >= 0) {
    inteiro = t.slice(0, virgula).replace(/\D/g, '')
    frac = t.slice(virgula + 1).replace(/\D/g, '')
  } else if (pontoFinal && !pontoFinal[1]!.includes('.')) {
    inteiro = pontoFinal[1]!.replace(/\D/g, '')
    frac = pontoFinal[2]!
  } else {
    inteiro = t.replace(/\D/g, '')
  }
  inteiro = inteiro.replace(/^0+(?=\d)/, '').slice(0, MAX_DIGITOS_REAIS)
  const centavos = Number((frac + '00').slice(0, 2))
  return Number(inteiro || '0') * 100 + centavos
}

/** Valor a partir do qual um campo antes vazio ganha o aviso "confira". R$ 1.000,00. */
export const LIMITE_AVISO_CENTAVOS = 100_000
/** Salto que dispara o aviso: pelo menos 10 vezes o valor anterior e R$ 50,00 a mais. */
const FATOR_SALTO = 10
const SALTO_MINIMO_CENTAVOS = 5_000

/** Mesmo critério do aviso de salto: o novo valor é pelo menos 10 vezes o anterior e R$ 50,00 maior. */
export function ehSaltoGrande(anterior: number | null, novo: number | null): boolean {
  return anterior !== null && anterior > 0 && novo !== null && novo >= anterior * FATOR_SALTO && novo - anterior >= SALTO_MINIMO_CENTAVOS
}

/** Texto do aviso, ou null quando o valor digitado parece normal. */
export function avisoDeValor(
  anterior: number | null,
  novo: number | null,
  /** Liga o aviso de "campo vazio passou de R$ 1.000" (só para preço de item e opção). */
  avisarValorAlto = false,
): string | null {
  if (novo === null) return null
  if (anterior !== null && anterior > 0) {
    if (novo >= anterior * FATOR_SALTO && novo - anterior >= SALTO_MINIMO_CENTAVOS) {
      return `Confira: era ${brl(anterior)} e agora vale ${brl(novo)}.`
    }
    return null
  }
  if (avisarValorAlto && novo >= LIMITE_AVISO_CENTAVOS) return `Confira: este campo vale ${brl(novo)}.`
  return null
}
