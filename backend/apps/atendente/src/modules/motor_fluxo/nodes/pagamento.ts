// Node `pagamento`: forma de pagamento por botoes (Pix, dinheiro, cartao na entrega). Registrado
// o metodo, propoe criar o pedido (o motor cria o pedido `novo`, calcula a taxa e avisa o cliente
// com o codigo gerado; a geracao do BR Code do Pix e do modulo pagamentos, onda 3). SEM LLM.
import type { EfeitoProposto, NodeContract } from '@whaviso/shared/contracts'
import { efeitoCobrancaPix, efeitoCriarPedido, efeitoEstado, saida, texto } from '../acoes'
import { promptPagamento, reapresentar, sinalDaConversa } from '../comum'
import { escolherBotao } from '../entrada'
import { opcoesPagamento } from '../opcoes'
import { BOTAO_PAG_CARTAO, BOTAO_PAG_DINHEIRO, BOTAO_PAG_PIX } from '../ids'
import { ConfigVazia, type EntradaTurno, type EstadoFluxo } from '../tipos'

const POR_BOTAO: Record<string, EstadoFluxo['pagamento']> = {
  [BOTAO_PAG_PIX]: 'pix',
  [BOTAO_PAG_DINHEIRO]: 'dinheiro',
  [BOTAO_PAG_CARTAO]: 'cartao',
}

const PERGUNTA_TROCO = 'Vai pagar em dinheiro. Troco para quanto? Responda o valor da nota (ex.: 50) ou "sem troco".'
const SEM_TROCO = /^\s*(n[aã]o|nao|sem\s+troco|n[aã]o\s+precisa|tenho\s+trocado|trocado)\b/i

/** Lê o valor da nota em centavos ("50", "R$ 100,00", "50 reais"). Null = não entendi; 0 = sem troco. */
export function lerTroco(bruto: string): number | null {
  if (SEM_TROCO.test(bruto)) return 0
  const m = /(\d{1,5})(?:[.,](\d{1,2}))?(?!\d)/.exec(bruto)
  if (!m) return null
  const centavos = Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0') || 0)
  return centavos
}

export const pagamentoNode: NodeContract<ConfigVazia, EntradaTurno> = {
  tipo: 'pagamento',
  usaLlm: false,
  configSchema: ConfigVazia,
  async executar(entrada) {
    const { evento, estado, pixDisponivel } = entrada
    if (estado.aguardando === 'pagamento_troco') {
      const valor = evento.texto ? lerTroco(evento.texto) : null
      if (valor === null) return reapresentar(estado, texto(PERGUNTA_TROCO))
      const fechado: EstadoFluxo = {
        ...estado, etapa: 'acompanhar', aguardando: null, troco_para_centavos: valor > 0 ? valor : null, apresentados: [], falhas: 0,
      }
      return saida('acompanhar', [], [efeitoEstado(fechado), efeitoCriarPedido()])
    }
    const botaoId = escolherBotao(evento, opcoesPagamento(pixDisponivel))
    const metodo = botaoId ? POR_BOTAO[botaoId] : undefined
    // Sem chave Pix ativa (nunca cadastrada ou removida no meio da conversa), Pix nao e aceito.
    if (!metodo || (metodo === 'pix' && !pixDisponivel)) {
      return reapresentar(estado, promptPagamento(pixDisponivel, sinalDaConversa(entrada)))
    }
    // Dinheiro: pergunta o troco antes de criar o pedido, para o motoboy sair sabendo quanto levar.
    if (metodo === 'dinheiro') {
      const pergunta: EstadoFluxo = { ...estado, pagamento: metodo, aguardando: 'pagamento_troco', troco_para_centavos: null, apresentados: [], falhas: 0 }
      return saida('pagamento', [texto(PERGUNTA_TROCO)], [efeitoEstado(pergunta)])
    }
    const proximo: EstadoFluxo = { ...estado, etapa: 'acompanhar', pagamento: metodo, apresentados: [], falhas: 0 }
    // O motor efetiva: cria o pedido `novo` (preco/taxa no servidor) e avisa com o codigo. No Pix,
    // ainda gera o BR Code "copia e cola" do pedido (DETERMINISTICO; gerar BR Code nao e confirmar
    // pagamento, SEC-061). A ordem importa: cobranca_pix roda DEPOIS de criar_pedido (usa id/total).
    const efeitos: EfeitoProposto[] = [efeitoEstado(proximo), efeitoCriarPedido()]
    if (metodo === 'pix') efeitos.push(efeitoCobrancaPix())
    return saida('acompanhar', [], efeitos)
  },
}
