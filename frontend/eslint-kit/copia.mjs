// Componente de módulo com o nome de uma peça da biblioteca (ou o sinônimo em português).
import { PECAS, relator } from './comum.mjs'

const SINONIMOS = {
  Cartao: 'Card', Botao: 'Button', BotaoIcone: 'Button', Selo: 'Badge', Etiqueta: 'Badge', Modal: 'Dialog', Janela: 'Dialog', Dialogo: 'Dialog',
  Confirmacao: 'ConfirmDialog', Vazio: 'EmptyState', EstadoVazio: 'EmptyState', Erro: 'ErrorState', EstadoErro: 'ErrorState', Esqueleto: 'Skeleton',
  Carregando: 'Spinner', Abas: 'Tabs', Tabela: 'TableResponsive', Interruptor: 'Switch', Kpi: 'StatCard', Indicador: 'StatCard', Metrica: 'StatCard',
  BarrasVerticais: 'GraficoBarras', Campo: 'Field', Segmentado: 'SegmentedControl', Aviso: 'Banner', Dica: 'InfoHint', Barra: 'MeterBar', Iniciais: 'Avatar',
}
const ENFEITES = /^(Meu|Minha|Mini|Novo|Base|Simples)|(Simples|Base|Local|Proprio|Novo|\d)$/g

export function pecaParecida(nome) {
  if (PECAS.has(nome)) return nome
  const limpo = nome.replace(ENFEITES, '')
  if (PECAS.has(limpo)) return limpo
  return SINONIMOS[nome] ?? SINONIMOS[limpo] ?? null
}

const temJsx = (no) => {
  if (!no || typeof no.type !== 'string') return false
  if (no.type === 'JSXElement' || no.type === 'JSXFragment') return true
  return Object.entries(no).some(([k, v]) => k !== 'parent' && (Array.isArray(v) ? v.some(temJsx) : v && typeof v === 'object' && temJsx(v)))
}

export default {
  meta: { type: 'problem', docs: { description: 'Cópia de peça da biblioteca.' } },
  create(context) {
    const relatar = relator(context)
    const checar = (id, corpo) => {
      if (!id || !/^[A-Z][a-z]/.test(id.name)) return
      const peca = pecaParecida(id.name)
      if (!peca || !temJsx(corpo)) return
      // Quem monta a própria peça é composição do módulo, não cópia.
      if (new RegExp(`<${peca}\\b`).test(context.sourceCode.getText(corpo))) return
      relatar(id, `Componente "${id.name}" copia a peça "${peca}" de shared/ui. Apague e use ${peca}; se falta algo, acrescente uma prop ou variante à peça.`)
    }
    return {
      FunctionDeclaration(node) {
        checar(node.id, node.body)
      },
      VariableDeclarator(node) {
        const init = node.init
        if (init && (init.type === 'ArrowFunctionExpression' || init.type === 'FunctionExpression')) checar(node.id, init.body)
      },
    }
  },
}
