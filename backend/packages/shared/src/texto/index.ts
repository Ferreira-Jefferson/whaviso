// Casador único de texto livre (WhatsApp). Toda comparação de resposta do cliente com uma lista de
// opções passa por aqui: normaliza (acento, caixa, pontuação, letras repetidas) e casa com o rótulo e
// os sinônimos de cada opção. Função PURA e determinística. O que não casa devolve null: quem chama
// decide se repete a pergunta ou pede a classificação a uma LLM (sempre com saída enum e falha fechada).

/** Minúsculas e sem acento, mantendo pontuação e espaços (para ler datas e horas: "20/12 às 15h"). */
export function semAcentos(texto: string): string {
  return texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
}

/**
 * Minúsculas, sem acento, sem pontuação, espaços colapsados e letra repetida reduzida a uma só
 * ("simmm" vira "sim", "Pôde!!" vira "pode"). Dígitos ficam como estão ("100" não vira "10").
 * Aplique nos dois lados de toda comparação: o resultado é uma chave, não um texto para exibir.
 */
export function normalizarTexto(texto: string): string {
  return semAcentos(texto)
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/([a-z])\1+/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Palavras da chave normalizada, com plural simples removido ("marmitas" casa com "marmita"). */
function palavras(chave: string): string[] {
  return chave
    .split(' ')
    .filter(Boolean)
    .map((p) => (p.length > 3 && p.endsWith('s') ? p.slice(0, -1) : p))
}

const NEGACOES = new Set(['nao', 'nem', 'sem', 'nunca', 'jamais', 'tirar', 'tira', 'tire'])
const QUANTIDADES = new Set(['dois', 'duas', 'tres', 'quatro', 'cinco', 'seis'])
const LIGACOES = new Set(['de', 'do', 'da', 'dos', 'das', 'o', 'a', 'os', 'as', 'um', 'uma', 'no', 'na', 'em'])

export interface OpcaoCasavel {
  readonly id: string
  /** Rótulo mostrado ao cliente e sinônimos que ele costuma digitar. */
  readonly textos: readonly string[]
}

/** Tamanho máximo do texto aceito no modo "contém": mensagem longa demais deixa de ser uma escolha. */
const MAX_PALAVRAS_CONTEM = 8

function contem(alvo: readonly string[], frase: readonly string[]): boolean {
  if (frase.length === 0 || frase.length > alvo.length) return false
  for (let i = 0; i + frase.length <= alvo.length; i++) {
    if (frase.every((p, j) => alvo[i + j] === p)) return true
  }
  return false
}

export interface OpcoesCasamento {
  /**
   * `exato`: o texto inteiro precisa ser o rótulo ou um sinônimo (confirmação: "sim, mas sem cebola"
   * não confirma). `contem`: o texto pode trazer o rótulo no meio ("quero o pix"). Padrão: `contem`.
   */
  readonly modo?: 'exato' | 'contem'
}

/**
 * Casa o texto do cliente com UMA opção. Devolve o id ou null (sem casamento, ambíguo ou com negação).
 * Nunca adivinha: duas opções possíveis ou "não quero pix" devolvem null.
 */
export function casarOpcao(texto: string | null | undefined, opcoes: readonly OpcaoCasavel[], cfg: OpcoesCasamento = {}): string | null {
  if (!texto) return null
  const chave = normalizarTexto(texto)
  if (!chave) return null
  const frases = opcoes.map((o) => ({
    id: o.id,
    chaves: o.textos.map(normalizarTexto).filter(Boolean),
  }))

  const exatas = frases.filter((o) => o.chaves.includes(chave))
  if (exatas.length === 1) return exatas[0]!.id
  if (exatas.length > 1) return null
  if (cfg.modo === 'exato') return null

  const alvo = palavras(chave)
  if (alvo.length > MAX_PALAVRAS_CONTEM || alvo.some((p) => NEGACOES.has(p))) return null
  const achadas: { id: string; frase: string[] }[] = []
  for (const o of frases) {
    let melhor: string[] | null = null
    for (const c of o.chaves) {
      const frase = palavras(c)
      // Uma frase só de ligações ("o", "a") nunca casa sozinha.
      if (frase.every((p) => LIGACOES.has(p))) continue
      if (contem(alvo, frase) && (!melhor || frase.length > melhor.length)) melhor = frase
    }
    if (melhor) achadas.push({ id: o.id, frase: melhor })
  }
  // "Pizza doce" vence "Pizza" quando o texto traz as duas palavras: descarta a frase contida em outra.
  const finais = achadas.filter((a) => !achadas.some((b) => b !== a && b.frase.length > a.frase.length && contem(b.frase, a.frase)))
  if (finais.length !== 1) return null
  // Quantidade junto do nome ("2 marmitas") não é só uma escolha: quem chama trata o texto inteiro.
  const sobra = chave.split(' ').filter((p) => (/^\d+$/.test(p) || QUANTIDADES.has(p)) && !finais[0]!.frase.includes(p))
  return sobra.length > 0 ? null : finais[0]!.id
}

/**
 * O texto pede uma pessoa ("falar com atendente", "humano", "quero uma pessoa")? Conservador: só pedido
 * explícito. "quero 2 marmitas pra gente" NÃO é pedido de humano.
 */
export function pedeHumano(texto: string | null | undefined): boolean {
  if (!texto) return false
  // A chave já vem sem letra repetida: "pessoa" é "pesoa" e "passa" é "pasa".
  const t = normalizarTexto(texto)
  if (/\b(humano|humana|atendente|atendimento humano)\b/.test(t)) return true
  if (/\b(falar|conversar|chamar|chama|chame|pasa|pasar|transferir)\s+(com|para|pra)?\s*(uma|um|o|a)?\s*(pesoa|alguem|dono|dona|gerente|responsavel)\b/.test(t)) return true
  return /\b(quero|preciso|queria|gostaria)\s+(de\s+)?(falar\s+com\s+)?(uma\s+pesoa|alguem\s+de\s+verdade|alguem\s+da\s+loja|o\s+dono|a\s+dona|o\s+gerente)\b/.test(t)
}

/**
 * Tira o bairro do texto do logradouro quando o cliente o digitou junto da rua:
 * "Rua Doutor Zuquim 100, Limão" e "Rua Doutor Zuquim, Limão 100" viram "Rua Doutor Zuquim 100".
 * Só remove o bairro depois de vírgula ou traço, ou no fim depois do número; "Rua do Limão" fica como está.
 * Se a limpeza deixaria a rua vazia, devolve o texto original.
 */
export function semBairroNoLogradouro(logradouro: string, bairro: string | null | undefined): string {
  const b = semAcentos((bairro ?? '').trim()).replace(/\s+/g, ' ')
  if (!b) return logradouro
  let rua = logradouro
  const escapado = b.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const separado = new RegExp(`\\s*[,;\\-\\u2013]\\s*${escapado}(?![a-z0-9])`, 'g')
  const aposNumero = new RegExp(`(?<=\\d)\\s+${escapado}\\s*$`)
  for (let volta = 0; volta < 3; volta++) {
    // semAcentos mantém o tamanho do texto (acentos do português são uma letra só): os índices valem no original.
    const chave = semAcentos(rua)
    if (chave.length !== rua.length) return logradouro
    const m = separado.exec(chave) ?? aposNumero.exec(chave)
    separado.lastIndex = 0
    if (!m) break
    rua = rua.slice(0, m.index) + rua.slice(m.index + m[0].length)
  }
  const limpa = rua.replace(/\s{2,}/g, ' ').replace(/\s+,/g, ',').replace(/^[\s,;-]+|[\s,;-]+$/g, '')
  return limpa.length >= 3 ? limpa : logradouro
}
