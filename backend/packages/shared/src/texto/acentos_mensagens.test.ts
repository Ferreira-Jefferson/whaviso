// Tema 40: texto para gente (mensagem de erro da api, resposta do zap e do atendente) nunca
// sai sem acento. O teste lê os literais do código de produção (sem comentários) e falha ao
// achar palavra comum da lista sem acento. Só entram palavras que nunca são inglês nem código.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const BACKEND = join(__dirname, '..', '..', '..', '..')
const RAIZES = ['apps/api/src', 'apps/zap/src', 'apps/atendente/src', 'packages/shared/src']

function arquivos(dir: string, acc: string[] = []): string[] {
  let nomes: string[] = []
  try {
    nomes = readdirSync(dir)
  } catch {
    return acc
  }
  for (const nome of nomes) {
    const p = join(dir, nome)
    if (statSync(p).isDirectory()) {
      if (nome !== 'node_modules' && nome !== 'contracts') arquivos(p, acc)
    } else if (/\.ts$/.test(nome) && !/\.(test|spec)\.ts$/.test(nome) && !/test-support|test_support|[\\/]tests[\\/]/.test(p) && !/clientes[\\/]laboratorio\.ts$/.test(p)) acc.push(p)
  }
  return acc
}

const semComentarios = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[\s;,{(])\/\/.*$/gm, '$1')

/** Literais com espaço ou iniciados em maiúscula: o que uma pessoa lê. Chave, caminho e code ficam de fora. */
function textos(codigo: string): string[] {
  const saida: string[] = []
  for (const m of codigo.matchAll(/'([^'\\\n]*)'|"([^"\\\n]*)"|`([^`\\]*)`/g)) {
    const t = (m[1] ?? m[2] ?? m[3] ?? '').replace(/\$\{[^}]*\}/g, '')
    if (/\n/.test(t) || /\bpublic\.|::|\b(select|insert into|update|delete from) /i.test(t) || /\w_\w|\w\d\b/.test(t)) continue // SQL e identificador
    if (/^[\w.]+(, [\w.]+)+$/.test(t) || /^\w+ = $/.test(t) || /\{"/.test(t) || t.startsWith("${")) continue // lista de colunas, atribuição de SQL, JSON de prompt
    if (/^[@./]/.test(t) || /^[a-z0-9_:.-]+$/.test(t) || /^[A-Z0-9_]+$/.test(t)) continue
    if (/^(GET|POST|PUT|PATCH|DELETE) \//.test(t)) continue
    if (/\s/.test(t) || /^[A-Z]/.test(t)) saida.push(t)
  }
  return saida
}

// Textos legados sem acento, mantidos de propósito: saídas já gravadas em `mensagens` ainda contam.
const LEGADOS = new Set([
  'Aqui eu ajudo so com os pedidos e o cardapio da loja. Quer ver o cardapio ou fazer um pedido?',
  'Posso ajudar so com pedidos da loja. Se precisar de um pedido, e so me chamar.',
])

const SEM_ACENTO = [
  'nao', 'voce', 'voces', 'codigos?', 'invalid[oa]s?', 'numeros?', 'horarios?', 'enderecos?', 'endereco',
  'mes', 'tambem', 'alem', 'pagina', 'descricao', 'configuracoes?', 'notificacoes?', 'servicos?',
  'usuarios?', 'opcoes', 'opcao', 'excecoes', 'promocoes', 'avaliacoes', 'relatorios?', 'observacoes',
  'situacao', 'informacoes', 'informacao', 'cardapios?', 'salao', 'ultimos?', 'ultimas?', 'secoes', 'secao',
  'lancamentos?', 'atencao', 'inicio', 'comecar', 'cobranca', 'confirmacao', 'confirmacoes', 'conexao',
  'autenticacao', 'autorizacao', 'permissao', 'permissoes', 'sessao', 'sessoes', 'versao', 'integracao',
  'operacao', 'validacao', 'solicitacao', 'identificacao', 'transacao', 'pedido ja', 'ja',
  'maximo', 'minimo', 'periodo', 'obrigatorios?', 'disponiveis', 'disponivel', 'possivel', 'impossivel',
  'unico', 'unica', 'publico', 'proximo', 'proxima', 'util', 'orcamento', 'saida', 'credito', 'debito',
  'saldo ja', 'preco', 'precos', 'regiao', 'regioes', 'padrao', 'pais', 'ate', 'esta', 'e-mail invalido',
  'historico', 'estoque ja', 'fechamento ja', 'caixa ja', 'ficara', 'sera', 'ira', 'tera', 'podera',
]
// "ate", "esta", "mes", "saida", "util" e "inicio" existem sem acento em outros sentidos: só
// contam em frase conhecida. As demais valem sozinhas.
const AMBIGUAS = new Set(['ate', 'esta', 'mes', 'saida', 'util', 'inicio', 'credito', 'debito', 'pais', 'publico', 'ultimo', 'ultimos', 'sera', 'ira', 'tera', 'ficara', 'podera', 'padrao', 'saldo ja', 'estoque ja', 'fechamento ja', 'caixa ja', 'pedido ja', 'e-mail invalido', 'ja'])
const SOZINHAS = SEM_ACENTO.filter((p) => !AMBIGUAS.has(p))
const REGEX = new RegExp(`(^|[^\\p{L}_-])(${SOZINHAS.join('|')})(?![\\p{L}_-])`, 'iu')
const FRASES = [
  /\b[Aa]te (as|o|a|os|\d)\b/, /\b[Ee]sta (em|sem|aberta|aberto|fechada|fechado|pronto|pronta|inativ|ativ|cadastrad|desativad)/,
  /\bja (existe|foi|esta|tem|ha|está|há)\b/i, /\b[Jj]a [a-zà-ú]+(ou|ada|ado|ida|ido)\b/,
  /\b[Ss]era (enviad|cancelad|criad|apagad)/, /\b(do|no|neste|este|um|por) mes\b/i, /\bMes\b/, /\bSaida\b/, /\bInicio\b/,
  /\bUtil\b/, /\bPais\b/, /\bpublico\b/, /\bCredito\b/, /\bDebito\b/, /\bPadrao\b/, /\bUltimo\b/, /\bUltimos\b/,
]

describe('textos do backend com acento', () => {
  it('nenhuma mensagem traz palavra comum sem acento', () => {
    const achados: string[] = []
    for (const raiz of RAIZES) {
      for (const p of arquivos(join(BACKEND, raiz))) {
        for (const t of textos(semComentarios(readFileSync(p, 'utf8')))) {
          if (LEGADOS.has(t)) continue
          const m = REGEX.exec(t)
          const rotulo = `${p.slice(BACKEND.length + 1).replaceAll('\\', '/')}: "${t.slice(0, 90)}"`
          if (m) achados.push(`${rotulo} (${m[2]})`)
          else if (FRASES.some((f) => f.test(t))) achados.push(rotulo)
        }
      }
    }
    expect(achados).toEqual([])
  })

  it('o detector pega os exemplos', () => {
    for (const ruim of ['Entrada invalida: id', 'Nao foi possivel', 'Informe o numero', 'Voce nao pode', 'Mes invalido', 'Horario fechado', 'ja existe uma loja']) {
      expect(REGEX.test(ruim) || FRASES.some((f) => f.test(ruim))).toBe(true)
    }
    for (const bom of ['Entrada inválida: id', 'Não foi possível', 'Informe o número', 'Você não pode', 'Mês inválido', 'Horário fechado', 'já existe uma loja']) {
      expect(REGEX.test(bom) || FRASES.some((f) => f.test(bom))).toBe(false)
    }
  })
})
