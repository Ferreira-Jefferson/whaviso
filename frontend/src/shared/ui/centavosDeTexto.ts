// Conversão do texto digitado em reais para centavos (int). Usada só pelo MoneyInput.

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
  const virgula = t.lastIndexOf(',')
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
