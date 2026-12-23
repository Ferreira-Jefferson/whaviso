// Peças comuns das regras do kit: leitura de classes, tokens do index.css e exceções.
import { readFileSync, readdirSync } from 'node:fs'

const RAIZ = new URL('../src/', import.meta.url)
const ler = (caminho) => {
  try {
    return readFileSync(new URL(caminho, RAIZ), 'utf8')
  } catch {
    return ''
  }
}

/** hex (minúsculo, 6 dígitos) -> nome do token de cor declarado no index.css. */
export const TOKENS_DE_COR = new Map(
  [...ler('index.css').matchAll(/--(?:color|cor)-([a-z0-9-]+):\s*#([0-9a-fA-F]{3,8})\b/g)].map((m) => [normalizarHex(m[2]), m[1]]),
)

export function normalizarHex(hex) {
  const h = hex.toLowerCase()
  return h.length <= 4 ? [...h].map((c) => c + c).join('') : h
}

/** Nomes das peças de shared/ui: exportados pelo index.ts e nomes de arquivo. Lidos a cada execução. */
export const PECAS = (() => {
  const nomes = new Set()
  for (const m of ler('shared/ui/index.ts').matchAll(/export\s*\{([^}]*)\}/g)) {
    for (const item of m[1].split(',')) {
      const nome = item.trim().split(/\s+as\s+/).pop()
      if (/^[A-Z][a-z]/.test(nome)) nomes.add(nome)
    }
  }
  try {
    for (const arq of readdirSync(new URL('shared/ui/', RAIZ))) {
      const m = /^([A-Z][A-Za-z0-9]+)\.tsx$/.exec(arq)
      if (m) nomes.add(m[1])
    }
  } catch {
    // Sem a pasta (teste isolado): vale o que veio do index.ts.
  }
  return nomes
})()

/** Separa uma string em classes. `variantes` guarda o prefixo (`sm:`, `hover:`) e `base` o utilitário. */
export function classesDe(texto) {
  return texto
    .split(/\s+/)
    .filter(Boolean)
    .map((token) => {
      let nivel = 0
      let corte = 0
      for (let i = 0; i < token.length; i++) {
        const c = token[i]
        if (c === '[' || c === '(') nivel++
        else if (c === ']' || c === ')') nivel--
        else if (c === ':' && nivel === 0) corte = i + 1
      }
      return { token, variantes: token.slice(0, corte), base: token.slice(corte).replace(/^!|!$/g, '').replace(/^-/, '') }
    })
}

/** Visita toda string do arquivo (literal ou pedaço de template), menos caminhos de import. */
export function paraCadaTexto(checar) {
  return {
    Literal(node) {
      if (typeof node.value !== 'string') return
      const pai = node.parent
      if (pai && (pai.type === 'ImportDeclaration' || pai.type.startsWith('Export') || pai.type === 'ImportExpression' || pai.type === 'TSLiteralType')) return
      checar(node.value, node)
    },
    TemplateElement(node) {
      checar(node.value.cooked ?? node.value.raw, node)
    },
  }
}

/** Nome da propriedade (objeto) ou do atributo (JSX) que recebe este texto. */
export function chaveDe(node) {
  let atual = node
  while (atual.parent) {
    const pai = atual.parent
    if (pai.type === 'Property' && pai.value === atual) return pai.key.name ?? String(pai.key.value ?? '')
    if (pai.type === 'JSXAttribute') return String(pai.name.name)
    if (pai.type === 'VariableDeclarator') return pai.id.name ?? ''
    if (!['ConditionalExpression', 'LogicalExpression', 'JSXExpressionContainer', 'TemplateLiteral', 'ArrayExpression', 'TSAsExpression'].includes(pai.type)) return ''
    atual = pai
  }
  return ''
}

export const nomeJsx = (nome) =>
  nome.type === 'JSXIdentifier' ? nome.name : nome.type === 'JSXMemberExpression' ? `${nomeJsx(nome.object)}.${nome.property.name}` : ''

export const atributo = (abertura, nome) => abertura.attributes.find((a) => a.type === 'JSXAttribute' && a.name.name === nome)

/** Valor literal de um atributo JSX (`type="file"`), ou null se for dinâmico. */
export function valorFixo(attr) {
  if (!attr?.value) return null
  if (attr.value.type === 'Literal') return String(attr.value.value)
  const e = attr.value.expression
  return e?.type === 'Literal' ? String(e.value) : null
}

/** Todas as strings que podem compor o className de um elemento: cn(), template, ternário e constantes. */
export function textosDaExpressao(context, inicio) {
  const textos = []
  const vistos = new Set()
  const andar = (node, fundo = 0) => {
    if (!node || vistos.has(node) || fundo > 8) return
    vistos.add(node)
    const ir = (n) => andar(n, fundo + 1)
    switch (node.type) {
      case 'Literal':
        if (typeof node.value === 'string') textos.push(node.value)
        break
      case 'TemplateLiteral':
        for (const q of node.quasis) textos.push(q.value.cooked ?? q.value.raw)
        node.expressions.forEach(ir)
        break
      case 'JSXExpressionContainer':
      case 'TSAsExpression':
      case 'TSSatisfiesExpression':
      case 'TSNonNullExpression':
      case 'ChainExpression':
        ir(node.expression)
        break
      case 'CallExpression':
        node.arguments.forEach(ir)
        break
      case 'ConditionalExpression':
        ir(node.consequent)
        ir(node.alternate)
        break
      case 'LogicalExpression':
        if (node.operator !== '&&') ir(node.left)
        ir(node.right)
        break
      case 'BinaryExpression':
        ir(node.left)
        ir(node.right)
        break
      case 'ArrayExpression':
        node.elements.forEach(ir)
        break
      case 'ObjectExpression':
        for (const p of node.properties) if (p.type === 'Property') ir(p.value)
        break
      case 'MemberExpression':
        ir(node.object)
        break
      case 'Identifier': {
        let escopo = context.sourceCode.getScope(node)
        while (escopo) {
          const variavel = escopo.set.get(node.name)
          if (variavel) {
            const def = variavel.defs[0]
            if (def?.type === 'Variable' && def.node.init) ir(def.node.init)
            break
          }
          escopo = escopo.upper
        }
        break
      }
      default:
    }
  }
  andar(inicio)
  return textos
}

export const classesDoElemento = (context, abertura) => {
  const attr = atributo(abertura, 'className')
  return attr?.value ? classesDe(textosDaExpressao(context, attr.value).join(' ')) : []
}

// ---------------------------------------------------------------------------
// Exceções: `kit-excecao: motivo` num comentário na linha (ou na linha de cima).
// ---------------------------------------------------------------------------
export const EXCECAO = /kit-excecao\b:?\s*(.*)/s
export const MOTIVO_MINIMO = 10

/** Exceções aceitas nesta execução: o kit-medir lê daqui para contar. */
export const excecoesUsadas = []

export const motivoDe = (comentario) => (EXCECAO.exec(comentario.value)?.[1] ?? '').replace(/\s*\*+\s*$/, '').trim()

/** context.report que respeita a exceção escrita. */
export function relator(context) {
  const porLinha = new Map()
  for (const c of context.sourceCode.getAllComments()) {
    if (!EXCECAO.test(c.value) || motivoDe(c).length < MOTIVO_MINIMO) continue
    porLinha.set(c.loc.end.line, motivoDe(c))
  }
  return (node, message) => {
    const linha = node.loc.start.line
    const motivo = porLinha.get(linha) ?? porLinha.get(linha - 1)
    if (motivo) excecoesUsadas.push({ arquivo: context.filename, linha, regra: context.id, motivo })
    else context.report({ node, message })
  }
}
