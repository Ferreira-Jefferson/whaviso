const semAcento = (t: string): string => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase()

/** True quando o texto da rua já termina com o bairro (sem acento, sem diferença de maiúscula). */
export function ruaJaTemBairro(rua: string, bairro: string | null | undefined): boolean {
  const b = semAcento(bairro ?? '')
  if (!b) return false
  const r = semAcento(rua)
  return r === b || r.endsWith(`, ${b}`) || r.endsWith(` - ${b}`)
}

/**
 * Resumo do endereço do cartão ("rua, número · bairro"). O geocodificador às vezes grava o bairro
 * dentro do logradouro; nesse caso o bairro não entra de novo (cida-r18-001).
 */
export function montarResumoEndereco(rua: string | null, bairro: string | null): string | null {
  const r = rua?.trim() ?? ''
  const b = bairro?.trim() ?? ''
  if (!r) return null
  return b && !ruaJaTemBairro(r, b) ? `${r} · ${b}` : r
}

/** Bairro para mostrar ao lado do resumo da rua: null quando a rua já o traz (evita "Limão · Limão"). */
export function bairroSemRepetir(rua: string | null, bairro: string | null): string | null {
  return rua && ruaJaTemBairro(rua, bairro) ? null : bairro
}
