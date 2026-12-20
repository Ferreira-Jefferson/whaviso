// Templates que a loja escolhe numa campanha: só os de divulgação (chave "camp.") e com nome legível.
// A api devolve também templates de sistema (ex.: "Corrida motoboy") e um nome derivado da chave
// ("Camp volta 30 dias"), que não servem para a dona escolher.

interface ComChaveENome {
  chave: string
  nome: string
}

/** Só template de campanha: a chave começa com "camp.". */
export function ehTemplateDeCampanha(chave: string): boolean {
  return chave.startsWith('camp.')
}

/** "Camp volta 30 dias" vira "Volta 30 dias": tira o prefixo técnico do nome derivado da chave. */
export function nomeDoTemplate(t: ComChaveENome): string {
  if (!ehTemplateDeCampanha(t.chave)) return t.nome
  const semPrefixo = t.nome.replace(/^camp\s+/i, '').trim()
  if (!semPrefixo) return t.nome
  return semPrefixo.charAt(0).toUpperCase() + semPrefixo.slice(1)
}

export function paraEscolhaDeCampanha<T extends ComChaveENome>(itens: T[]): T[] {
  return itens.filter((t) => ehTemplateDeCampanha(t.chave)).map((t) => ({ ...t, nome: nomeDoTemplate(t) }))
}
