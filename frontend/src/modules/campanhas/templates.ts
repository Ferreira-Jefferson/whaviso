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

// A chave é ASCII (sem acento) e o template não tem campo de nome legível. Recolocamos o acento nas
// palavras comuns de divulgação; palavra fora da lista fica como veio da chave.
const ACENTOS: Record<string, string> = {
  terca: 'terça', promocao: 'promoção', promocoes: 'promoções', sabado: 'sábado', feijoada: 'feijoada',
  ola: 'olá', cafe: 'café', almoco: 'almoço', voce: 'você', nao: 'não', ultima: 'última', ultimo: 'último',
  fidelidade: 'fidelidade', saudade: 'saudade', combo: 'combo', dia: 'dia', pizza: 'pizza',
  gratis: 'grátis', exclusivo: 'exclusivo', cupom: 'cupom', oferta: 'oferta', sexta: 'sexta',
  domingo: 'domingo', semana: 'semana', ate: 'até', so: 'só', esta: 'está', ja: 'já', tambem: 'também',
  proximo: 'próximo', pedido: 'pedido', aniversario: 'aniversário', novidade: 'novidade', cardapio: 'cardápio',
}

function comAcento(texto: string): string {
  return texto.replace(/[a-z]+/gi, (w) => {
    const certo = ACENTOS[w.toLowerCase()]
    if (!certo) return w
    return w[0] === w[0]!.toUpperCase() ? certo.charAt(0).toUpperCase() + certo.slice(1) : certo
  })
}

/** "Camp volta 30 dias" vira "Volta 30 dias": tira o prefixo técnico do nome derivado da chave. */
export function nomeDoTemplate(t: ComChaveENome): string {
  if (!ehTemplateDeCampanha(t.chave)) return t.nome
  const semPrefixo = t.nome.replace(/^camp\s+/i, '').trim()
  if (!semPrefixo) return t.nome
  const nome = comAcento(semPrefixo)
  return nome.charAt(0).toUpperCase() + nome.slice(1)
}

export function paraEscolhaDeCampanha<T extends ComChaveENome>(itens: T[]): T[] {
  return itens.filter((t) => ehTemplateDeCampanha(t.chave)).map((t) => ({ ...t, nome: nomeDoTemplate(t) }))
}
