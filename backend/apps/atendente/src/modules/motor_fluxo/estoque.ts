// Saldo de estoque no atendimento (PURO): o carrinho nunca pede mais do que o saldo do item. Quando pede,
// o motor corta até o saldo e pergunta ao cliente se serve assim. O banco continua sendo o guarda final
// (gatilho de baixa), para o caso de outro pedido levar o saldo no meio do fechamento.
import type { MensagemProposta } from '@whaviso/shared/contracts'
import { botoes } from './acoes'
import { BOTAO_CANCELAR, BOTAO_CONFIRMAR, BOTAO_MAIS } from './ids'
import { resumoCarrinho } from './resumo'
import type { CardapioCtx, EstadoFluxo, LinhaCarrinho } from './tipos'

export interface Falta {
  nome: string
  saldo: number
}

export interface CorteDeSaldo {
  carrinho: LinhaCarrinho[]
  faltas: Falta[]
}

/** Soma as linhas do mesmo item e corta o que passar do saldo. Item sem contador não tem limite. */
export function cortarAoSaldo(cardapio: CardapioCtx, carrinho: readonly LinhaCarrinho[]): CorteDeSaldo {
  const resto = new Map<string, number>()
  const faltas = new Map<string, Falta>()
  const cortado: LinhaCarrinho[] = []
  for (const linha of carrinho) {
    const item = cardapio.itensPorId.get(linha.item_id)
    if (!item || item.saldo == null) {
      cortado.push(linha)
      continue
    }
    const sobra = resto.get(item.id) ?? item.saldo
    const quantidade = Math.min(linha.quantidade, sobra)
    resto.set(item.id, sobra - quantidade)
    if (quantidade < linha.quantidade) faltas.set(item.id, { nome: item.nome, saldo: item.saldo })
    if (quantidade > 0) cortado.push({ ...linha, quantidade })
  }
  return { carrinho: cortado, faltas: [...faltas.values()] }
}

/** Estado que espera a resposta do cliente: carrinho já cortado, de volta à confirmação. */
export function estadoComSaldo(estado: EstadoFluxo, carrinho: LinhaCarrinho[]): EstadoFluxo {
  return {
    ...estado, etapa: 'confirmar', carrinho, aguardando: null, agendado_para: null, apresentados: [],
    item_id: null, grupos_pendentes: [], opcoes_grupo: [], opcoes_ids: [], falhas: 0,
  }
}

/** "Só temos 2 de X. Quer 2?", com o resumo já ajustado e os botões de confirmação. */
export function perguntaDoSaldo(cardapio: CardapioCtx, corte: CorteDeSaldo): MensagemProposta {
  const partes = corte.faltas.map((f) => `${f.saldo} de ${f.nome}`)
  const lista = partes.length > 1 ? `${partes.slice(0, -1).join(', ')} e ${partes.at(-1)}` : partes[0]
  const pergunta = corte.faltas.length > 1 ? 'Quer essas quantidades?' : `Quer ${corte.faltas[0]!.saldo}?`
  return botoes(`Só temos ${lista}. ${pergunta}\n\n${resumoCarrinho(cardapio, corte.carrinho).texto}`, [
    { id: BOTAO_CONFIRMAR, rotulo: 'Confirmar' },
    { id: BOTAO_MAIS, rotulo: 'Adicionar mais' },
    { id: BOTAO_CANCELAR, rotulo: 'Cancelar' },
  ])
}
