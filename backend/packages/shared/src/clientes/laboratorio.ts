import { createHash, randomUUID } from 'node:crypto'
import { ok, falha, Permanente } from './erros'
import type { ClienteLLM, CompletarEntrada, RespostaCompletar, UsoLlm } from './llm'
import type { ClienteMapas, Geocodificado, Ponto } from './mapas'
import { matrizEuclidiana, rotaEuclidiana } from './fakes/mapas'
import { FakeClienteWhats } from './fakes/whats'
import type { ClienteWhats } from './whats'

// Falsos do laboratório das personas (só dev). Nada aqui fala com provedor real: serve para o dono
// ver na tela o que antes só a produção provava (atendente, Pix, nota fiscal, ponto no mapa).
//
// Regra única de ativação: a variável LABORATORIO_PERSONAS=1 no processo. Sem ela, todo serviço usa o
// provedor real. Com NODE_ENV=production, a variável é recusada: o boot falha em vez de ligar falso.

export const VAR_LABORATORIO = 'LABORATORIO_PERSONAS'

type Ambiente = Record<string, string | undefined>

/** true só quando o laboratório pediu os falsos e o processo não é de produção. */
export function laboratorioLigado(env: Ambiente = process.env): boolean {
  if ((env[VAR_LABORATORIO] ?? '').trim() !== '1') return false
  return (env.NODE_ENV ?? '').trim().toLowerCase() !== 'production'
}

/** Chame no boot de cada serviço: em produção, a variável do laboratório derruba o boot. */
export function recusarLaboratorioEmProducao(env: Ambiente = process.env): void {
  const pediu = (env[VAR_LABORATORIO] ?? '').trim() !== ''
  if (pediu && (env.NODE_ENV ?? '').trim().toLowerCase() === 'production') {
    throw new Error(`${VAR_LABORATORIO} não pode existir em produção: a variável liga provedores falsos`)
  }
}

// ---------------------------------------------------------------------------------------------
// Mapas: geocodificador falso, determinístico e sem rede.

const normalizar = (s: string): string =>
  s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim()

/** Centro aproximado de cada bairro que as personas usam. Fora desta lista o endereço não é achado. */
export const BAIRROS_LABORATORIO: Readonly<Record<string, Ponto>> = {
  pinheiros: { lat: -23.567, lng: -46.692 },
  'vila madalena': { lat: -23.553, lng: -46.691 },
  'casa verde': { lat: -23.511, lng: -46.656 },
  limao: { lat: -23.503, lng: -46.671 },
  consolacao: { lat: -23.553, lng: -46.66 },
  moema: { lat: -23.601, lng: -46.668 },
  'bela vista': { lat: -23.556, lng: -46.647 },
  centro: { lat: -23.545, lng: -46.633 },
  'itaim bibi': { lat: -23.585, lng: -46.677 },
  'vila mariana': { lat: -23.589, lng: -46.634 },
  liberdade: { lat: -23.559, lng: -46.635 },
  se: { lat: -23.55, lng: -46.634 },
  // Bairros das fichas das personas (Cida, Kenji, Patrícia) e das zonas da semente.
  'vila nova cachoeirinha': { lat: -23.482, lng: -46.668 },
  cachoeirinha: { lat: -23.482, lng: -46.668 },
  santana: { lat: -23.5, lng: -46.628 },
  'jardim paulista': { lat: -23.567, lng: -46.662 },
  sumare: { lat: -23.54, lng: -46.678 },
  'vila olimpia': { lat: -23.596, lng: -46.686 },
  'campo belo': { lat: -23.622, lng: -46.668 },
}

/** Ruas conhecidas que levam ao bairro certo mesmo sem o bairro no texto. */
const RUAS_LABORATORIO: Readonly<Record<string, string>> = {
  augusta: 'consolacao',
  consolacao: 'consolacao',
  'oscar freire': 'pinheiros',
  'teodoro sampaio': 'pinheiros',
  'harmonia': 'vila madalena',
  'paulista': 'bela vista',
  'ibirapuera': 'moema',
  'mariana sevilha': 'vila nova cachoeirinha',
  maracatins: 'moema',
}

/** Desvio fixo de até ~150 m por endereço: ruas diferentes dão pontos diferentes, o mesmo texto dá sempre o mesmo ponto. */
function desvio(texto: string): Ponto {
  const h = createHash('sha256').update(texto).digest()
  return { lat: ((h[0]! - 127.5) / 127.5) * 0.0015, lng: ((h[1]! - 127.5) / 127.5) * 0.0015 }
}

export function criarMapasLaboratorio(): ClienteMapas {
  return {
    async geocodificar(endereco: string) {
      const t = normalizar(endereco)
      let bairro = Object.keys(BAIRROS_LABORATORIO)
        .sort((a, b) => b.length - a.length)
        .find((b) => new RegExp(`(^|[^a-z])${b}([^a-z]|$)`).test(t))
      if (!bairro) bairro = Object.entries(RUAS_LABORATORIO).find(([rua]) => t.includes(rua))?.[1]
      if (!bairro) return falha(new Permanente('endereço não encontrado', { codigo: 'endereco_nao_encontrado' }))
      const base = BAIRROS_LABORATORIO[bairro]!
      const d = desvio(t)
      return ok<Geocodificado>({ lat: base.lat + d.lat, lng: base.lng + d.lng, precisao: 'rua' })
    },
    async matriz(origens: Ponto[], destinos: Ponto[]) {
      return ok(matrizEuclidiana(origens, destinos))
    },
    async rota(paradas: Ponto[]) {
      return ok(rotaEuclidiana(paradas))
    },
  }
}

// ---------------------------------------------------------------------------------------------
// LLM: falso determinístico. Entende poucas frases por palavra-chave e responde com o dado que as
// ferramentas devolvem. Nunca fala com a rede e não custa nada.

export const MODELO_LABORATORIO = 'laboratorio-1'
export const DIM_EMBEDDING_LABORATORIO = 1536

const usoZero = (tin: number, tout: number): UsoLlm => ({ tokensIn: tin, tokensOut: tout, custoEstimadoCentavos: 0 })

/** Vetor unitário por saco de palavras (hash das palavras): textos parecidos ficam perto, sem modelo. */
export function embeddingLaboratorio(texto: string): number[] {
  const v = new Array<number>(DIM_EMBEDDING_LABORATORIO).fill(0)
  const palavras = normalizar(texto).split(/[^a-z0-9%]+/).filter((p) => p.length >= 3)
  for (const p of palavras) {
    const h = createHash('sha256').update(p).digest()
    const i = h.readUInt16BE(0) % DIM_EMBEDDING_LABORATORIO
    v[i] = (v[i] ?? 0) + (h[2]! % 2 === 0 ? 1 : -1)
  }
  const norma = Math.hypot(...v)
  if (norma === 0) v[0] = 1
  return norma === 0 ? v : v.map((x) => x / norma)
}

const PARADAS = new Set(
  ('tem temos ter hoje amanha voces vcs o a os as de do da dos das um uma uns umas quero queria vou querer me ve ai ainda por favor ' +
    'pra para e ou que ha existe disponivel esta estao hj quanto custa qual quais preco valor sinal encomenda encomendas antecedencia ' +
    'com sem no na nos nas em se seria posso pode fazer gostaria saber ola oi bom dia boa tarde noite pedir pedido manda mandar').split(' '),
)

function termoDeBusca(texto: string): string {
  return normalizar(texto)
    .split(/[^a-z0-9]+/)
    .filter((p) => p.length >= 3 && !PARADAS.has(p))
    .slice(0, 2)
    .join(' ')
}

function textoDoCliente(entrada: CompletarEntrada): string {
  const atual = [...entrada.mensagens].reverse().find((m) => m.papel === 'user' && m.conteudo.includes('<<<MENSAGEM_DO_CLIENTE'))
  if (!atual) return entrada.mensagens.filter((m) => m.papel === 'user').at(-1)?.conteudo ?? ''
  const c = atual.conteudo
  const ini = c.indexOf('<<<MENSAGEM_DO_CLIENTE') + '<<<MENSAGEM_DO_CLIENTE'.length
  const fim = c.indexOf('FIM_DA_MENSAGEM>>>')
  return c.slice(ini, fim > ini ? fim : undefined).trim()
}

const NUMEROS: Record<string, number> = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5 }

/** Classifica a intenção (formato do prompt de entender_mensagem). Regras simples e previsíveis. */
export function intencaoLaboratorio(texto: string): Record<string, unknown> {
  const t = normalizar(texto)
  if (/\b(futebol|politica|previsao do tempo|piada|bitcoin|horoscopo)\b/.test(t)) {
    return { tipo: 'desconhecida', confianca: 0.9, motivo: 'fora_de_escopo' }
  }
  if (/\b(falar com (um |uma )?(humano|pessoa|atendente|gerente)|quero (um )?humano)\b/.test(t)) return { tipo: 'falar_com_humano', confianca: 0.95 }
  if (/\b(cancelar|cancela)\b/.test(t)) return { tipo: 'cancelar', confianca: 0.9 }
  if (/\b(cade|onde esta|acompanhar|status do pedido)\b/.test(t)) return { tipo: 'acompanhar', confianca: 0.9 }
  if (/\b(confirmo|confirmar|pode fechar|fechar o pedido|fecha o pedido)\b/.test(t)) return { tipo: 'confirmar', confianca: 0.9 }
  if (/\b(rua|avenida|av|travessa|alameda|cep|estrada)\b/.test(t) && /\d/.test(t)) {
    return { tipo: 'informar_endereco', confianca: 0.9, endereco: texto.trim().slice(0, 300) }
  }
  const pedir = /\b(quero|queria|vou querer|me ve|me manda|manda|adiciona|adicionar)\s+(?:(\d+|um|uma|dois|duas|tres|quatro|cinco)\s+)?(.+)$/.exec(t)
  if (pedir) {
    const quantidade = pedir[2] ? (/^\d+$/.test(pedir[2]) ? Math.min(99, Number(pedir[2])) : (NUMEROS[pedir[2]] ?? 1)) : 1
    const item = pedir[3]!.replace(/[?!.,;]+$/g, '').trim()
    if (item) return { tipo: 'adicionar_item', confianca: 0.9, item, quantidade, opcoes: [] }
  }
  if (/\b(tem|temos|ha|disponivel|hoje|quanto|preco|valor|custa|horario|abre|fecha|entrega|taxa|sinal|encomenda|antecedencia|pix|cardapio)\b/.test(t)) {
    const assunto = /\b(quanto|preco|valor|custa)\b/.test(t) ? 'preco'
      : /\b(horario|abre|fecha)\b/.test(t) ? 'horario'
      : /\b(taxa|entrega)\b/.test(t) ? 'taxa_entrega'
      : /\b(pix|sinal)\b/.test(t) ? 'pagamento'
      : /\bcardapio\b/.test(t) ? 'cardapio' : 'outro'
    const item = termoDeBusca(texto)
    return { tipo: 'consulta', confianca: 0.85, assunto, ...(item ? { item } : {}) }
  }
  return { tipo: 'desconhecida', confianca: 0.3, motivo: 'ambigua' }
}

interface ResultadoTool { nome: string; dados: unknown }

/** Lê os resultados de ferramenta que o harness devolveu como mensagens delimitadas. */
function resultadosDeTool(entrada: CompletarEntrada): ResultadoTool[] {
  const saida: ResultadoTool[] = []
  for (const m of entrada.mensagens) {
    const r = /^Resultado da ferramenta (\S+) /.exec(m.conteudo)
    if (!r) continue
    const ini = m.conteudo.indexOf('<<<RESULTADO_DE_FERRAMENTA')
    const fim = m.conteudo.indexOf('FIM_DO_RESULTADO>>>')
    if (ini < 0 || fim < 0) continue
    const corpo = m.conteudo.slice(ini + '<<<RESULTADO_DE_FERRAMENTA'.length, fim).trim()
    try {
      saida.push({ nome: r[1]!, dados: JSON.parse(corpo) })
    } catch {
      // resultado truncado: ignora
    }
  }
  return saida
}

const brl = (c: number) => `R$ ${(c / 100).toFixed(2).replace('.', ',')}`

function respostaFinal(texto: string, resultados: ResultadoTool[]): string {
  const cardapio = resultados.find((r) => r.nome === 'cardapio_buscar')?.dados as
    | { itens?: Array<{ nome: string; preco_centavos: number; disponivel: boolean; indisponivel_motivo?: string }> }
    | undefined
  const conhecimento = resultados.find((r) => r.nome === 'buscar_conhecimento')?.dados as { contexto?: string; trechos?: number } | undefined
  const partes: string[] = []
  const itens = cardapio?.itens ?? []
  const livres = itens.filter((i) => i.disponivel)
  if (livres.length > 0) {
    partes.push(`Temos sim: ${livres.map((i) => `${i.nome} (${brl(i.preco_centavos)})`).join(', ')}.`)
  } else if (itens.length > 0) {
    const motivo = itens[0]!.indisponivel_motivo === 'fora_do_dia' ? 'hoje não é o dia em que fazemos' : 'está esgotado'
    partes.push(`${itens.map((i) => i.nome).join(', ')}: ${motivo}.`)
  }
  if (conhecimento && (conhecimento.trechos ?? 0) > 0 && conhecimento.contexto) {
    const limpo = conhecimento.contexto
      .replace(/<<<[^\n]*\n?/g, ' ')
      .replace(/[A-Z_]+>>>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 400)
    partes.push(`Pelas regras da loja: ${limpo}`)
  }
  if (partes.length === 0) {
    return normalizar(texto).length > 0 ? 'Não encontrei isso aqui. Posso chamar uma pessoa da loja para ajudar?' : 'Como posso ajudar?'
  }
  return partes.join(' ')
}

/** LLM falso: classifica por palavra-chave, chama as ferramentas de leitura e responde com o que elas devolveram. */
export function criarLlmLaboratorio(): ClienteLLM {
  const resposta = (texto: string, chamadasFerramenta: RespostaCompletar['chamadasFerramenta'] = []): RespostaCompletar => ({
    texto,
    chamadasFerramenta,
    modelo: MODELO_LABORATORIO,
    uso: usoZero(10, Math.max(1, Math.ceil(texto.length / 4))),
  })
  return {
    async completar(entrada) {
      const sistema = entrada.mensagens.find((m) => m.papel === 'system')?.conteudo ?? ''
      // Prompt de entendimento de intenção: devolve o JSON da intenção.
      if (sistema.includes('classifica a intenção')) {
        return ok(resposta(JSON.stringify(intencaoLaboratorio(textoDoCliente(entrada)))))
      }
      // Laço do harness (tem ferramentas): 1º passo consulta, 2º responde com o resultado.
      if (entrada.ferramentas && entrada.ferramentas.length > 0) {
        const texto = textoDoCliente(entrada)
        const resultados = resultadosDeTool(entrada)
        if (resultados.length === 0) {
          const consulta = termoDeBusca(texto)
          const nomes = new Set(entrada.ferramentas.map((f) => f.nome))
          const chamadas: RespostaCompletar['chamadasFerramenta'] = []
          if (consulta && nomes.has('cardapio_buscar')) chamadas.push({ id: 'lab-1', nome: 'cardapio_buscar', argumentos: { consulta } })
          if (nomes.has('buscar_conhecimento')) {
            chamadas.push({ id: 'lab-2', nome: 'buscar_conhecimento', argumentos: { consulta: texto.slice(0, 300) || 'loja' } })
          }
          if (chamadas.length > 0) return ok(resposta('', chamadas))
        }
        return ok(resposta(JSON.stringify({ resposta: respostaFinal(texto, resultados), confianca: 0.9, precisa_humano: false })))
      }
      // Qualquer outro uso (importar cardápio, avaliações): saída vazia, que o serviço trata como inválida.
      return ok(resposta('{}'))
    },
    async transcrever(e) {
      return ok({ texto: `transcrição de laboratório (${e.audio.bytes.length} bytes)`, uso: usoZero(1, 1) })
    },
    async descreverImagem(e) {
      return ok({ descricao: `imagem de laboratório (${e.imagem.bytes.length} bytes)`, uso: usoZero(1, 1) })
    },
    async embutir(e) {
      return ok({ vetores: e.textos.map(embeddingLaboratorio), uso: usoZero(e.textos.length, 0) })
    },
  }
}

// ---------------------------------------------------------------------------------------------
// WhatsApp: o zap do laboratório nunca fala com a Meta. Valida o HMAC de verdade (o simulador assina
// o webhook com o mesmo segredo) e responde cada envio com um wamid novo, sem guardar histórico.

export function criarWhatsLaboratorio(segredoWebhook: string): ClienteWhats {
  const fake = new FakeClienteWhats(segredoWebhook)
  const sem = async <T>(p: Promise<T>): Promise<T> => {
    fake.chamadas.length = 0
    return p
  }
  const comWamid = async (p: ReturnType<ClienteWhats['enviarTexto']>) => {
    const r = await sem(p)
    return r.ok ? ok({ wamid: `wamid.lab.${randomUUID()}` }) : r
  }
  return {
    enviarTexto: (e) => comWamid(fake.enviarTexto(e)),
    enviarTemplate: (e) => comWamid(fake.enviarTemplate(e)),
    enviarInterativo: (e) => comWamid(fake.enviarInterativo(e)),
    enviarMidia: (e) => comWamid(fake.enviarMidia(e)),
    baixarMidia: (e) => sem(fake.baixarMidia(e)),
    marcarLida: (e) => sem(fake.marcarLida(e)),
    verificarAssinatura: (b, h) => fake.verificarAssinatura(b, h),
  }
}
