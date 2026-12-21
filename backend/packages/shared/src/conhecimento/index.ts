// Validador de conteudo do Conhecimento (RAG.md secao 3, "a trava critica"). Unica copia: a api valida
// ao criar/editar/aprovar e o atendente valida na ingestao e no cache, com a mesma regra.
// A base guarda so o estavel e textual. Dado vivo (preco, disponibilidade, status), PII (telefone/Pix)
// e segredo (token/chave) sao barrados antes de indexar. Heuristica: precisa com dado vivo, conservadora
// com dado sensivel. So o trecho de dado vivo volta na resposta; PII e segredo nunca voltam.
export interface ResultadoValidacao {
  ok: boolean
  motivos: string[]
  /** Trecho que disparou cada motivo de dado vivo (so desses: nunca PII nem segredo). */
  trechos: { motivo: string; trecho: string }[]
}

// Dado vivo muda com o tempo e fica no cardapio. A palavra solta ("hoje", "no momento") nao e dado
// vivo: "encomenda para hoje" e "no momento da retirada" sao regra estavel. So barra quando a
// palavra afirma um estado ("hoje temos", "aberto hoje", "no momento estamos sem").
const VIVO: ReadonlyArray<readonly [string, RegExp]> = [
  ['preco', /r\$\s*\d/i],
  ['preco', /\b\d{1,4}[.,]\d{2}\s*(reais|conto)\b/i],
  [
    'temporal',
    /\b(aberto|aberta|fechado|fechada|abrimos|fechamos|temos|tem|estamos|vendemos|fazemos|entregamos|funcionando)\s+(hoje|agora)\b/i,
  ],
  [
    'temporal',
    /\b(hoje|agora)\s+(temos|tem|estamos|est[aá]|est[aã]o|abrimos|fechamos|vendemos|fazemos|entregamos)(?=[\s,.!?;:]|$)/i,
  ],
  ['temporal', /\bneste momento\b/i],
  ['temporal', /\bno momento\s+(estamos|temos|tem|n[aã]o|sem|s[oó]|a loja)(?=[\s,.!?;:]|$)/i],
  ['disponibilidade', /\b(esgotad[oa]s?|indispon[ií]ve(l|is)|dispon[ií]ve(l|is)|em estoque|fora de estoque|acabou)\b/i],
  ['status_pedido', /\b(status do pedido|pedido\s*#?\s*\d|saiu para entrega|a caminho|pedido pronto)\b/i],
]
// Dado sensivel: o que identifica pessoa ou da acesso a conta. A palavra "Pix" sozinha NAO e dado
// ("sinal de 50% no Pix" e regra de pagamento); barra a chave, o codigo copia-e-cola e o CPF.
const SENSIVEL: ReadonlyArray<readonly [string, RegExp]> = [
  ['telefone', /(\+?55\s*)?\(?\d{2}\)?\s*9?\d{4}[-\s]?\d{4}/],
  ['pix', /\bchave\s+pix\s*(?:[:=-]|\u00e9)\s*\S*[\d@]\S{3,}/i],
  ['pix', /\bpix\b[^\n]{0,40}[\w.+-]+@[\w-]+\.[\w.]+/i],
  ['pix', /\bpix\b[^\n]{0,30}\b\d{11}(\d{3})?\b/i],
  ['pix', /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i],
  ['pix', /\b00020126[0-9A-Za-z]{10,}/],
  ['documento', /\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/],
  ['segredo', /\b(sk-[a-z0-9-]{8,}|bearer\s+[a-z0-9._-]{8,}|api[_\s-]?key|token\s*[:=])/i],
  ['segredo', /\b[A-Za-z0-9_-]{40,}\b/],
]
const CATEGORIAS_DE_DADO_VIVO = new Set(VIVO.map(([c]) => c))

function rodar(texto: string, padroes: ReadonlyArray<readonly [string, RegExp]>): ResultadoValidacao {
  const motivos: string[] = []
  const trechos: { motivo: string; trecho: string }[] = []
  for (const [categoria, re] of padroes) {
    const m = re.exec(texto)
    if (!m) continue
    if (!motivos.includes(categoria)) motivos.push(categoria)
    // So dado vivo devolve o trecho: ele nao e sensivel e o dono precisa saber o que mudar.
    if (CATEGORIAS_DE_DADO_VIVO.has(categoria) && !trechos.some((t) => t.motivo === categoria)) {
      trechos.push({ motivo: categoria, trecho: m[0].trim().slice(0, 40) })
    }
  }
  return { ok: motivos.length === 0, motivos, trechos }
}

/** Documento de conhecimento: barra dado vivo, PII e segredo. */
export function validarDocumento(...textos: string[]): ResultadoValidacao {
  return rodar(textos.join('\n'), [...VIVO, ...SENSIVEL])
}

/** Pergunta do golden set: pode falar de preco (duvida tipica), mas nao carregar PII/segredo. */
export function validarPergunta(...textos: string[]): ResultadoValidacao {
  return rodar(textos.join('\n'), SENSIVEL)
}

// Regra mais dura, so para o cache semantico e para a sugestao da IA: qualquer "hoje", "agora" ou
// "Pix" solto barra. Servir resposta velha do cache e pior que perder um acerto.
const CONSERVADOR: ReadonlyArray<readonly [string, RegExp]> = [
  ['preco', /r\$\s*\d/i],
  ['preco', /\b\d{1,4}[.,]\d{2}\s*(reais|conto)\b/i],
  ['temporal', /\b(hoje|agora|neste momento|no momento)\b/i],
  ['disponibilidade', /\b(esgotad[oa]s?|indispon[i\u00ed]ve(l|is)|dispon[i\u00ed]ve(l|is)|em estoque|fora de estoque|acabou)\b/i],
  ['status_pedido', /\b(status do pedido|pedido\s*#?\s*\d|saiu para entrega|a caminho|pedido pronto)\b/i],
  ['telefone', /(\+?55\s*)?\(?\d{2}\)?\s*9?\d{4}[-\s]?\d{4}/],
  ['pix', /\b(pix|chave pix|br\s?code|copia e cola|qr\s?code)\b/i],
  ['segredo', /\b(sk-[a-z0-9-]{8,}|bearer\s+[a-z0-9._-]{8,}|api[_\s-]?key|token\s*[:=])/i],
  ['segredo', /\b[A-Za-z0-9_-]{40,}\b/],
]

/** Sugestao da IA e cache: barra tambem a palavra solta. Nunca devolve o trecho, so a categoria. */
export function validarConteudoConservador(texto: string): ResultadoValidacao {
  return rodar(texto, CONSERVADOR)
}

/** Pode virar entrada de cache semantico? Pergunta e resposta precisam ser estaveis. */
export function podeCachear(pergunta: string, resposta: string): boolean {
  return validarConteudoConservador(pergunta).ok && validarConteudoConservador(resposta).ok
}
