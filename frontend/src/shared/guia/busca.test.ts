import { describe, expect, it } from 'vitest'
import { buscar } from './busca'
import { TAREFAS } from './catalogo'

const TELAS = [
  { caminho: 'promocoes', rotulo: 'Promoções', descricao: 'Cupons e combos para vender mais.' },
  { caminho: 'pessoas', rotulo: 'Pessoas', descricao: 'Equipe, cargos e escalas.' },
]
const primeira = (p: string) => buscar(p, TAREFAS, TELAS).tarefas[0]?.id

describe('busca do Guia', () => {
  it.each([
    ['como fecho o caixa?', 'caixa-fechar'],
    ['fechamento do caixa', 'caixa-fechar'],
    ['como eu abro o caixa', 'caixa-abrir'],
    ['quero tirar dinheiro da gaveta', 'caixa-sangria'],
    ['mudar preço', 'cardapio-preco'],
    ['como altero o valor de um produto', 'cardapio-preco'],
    ['acabou a coca, como desligo o item', 'cardapio-desligar'],
    ['cancelar pedido', 'pedido-cancelar'],
    ['cliente desistiu do pedido', 'pedido-cancelar'],
    ['cadastrar um prato novo', 'cardapio-item'],
    ['criar categoria', 'cardapio-categoria'],
    ['pedido por telefone', 'pedido-novo'],
  ])('"%s" acha %s', (pergunta, id) => {
    expect(primeira(pergunta)).toBe(id)
  })

  it('assunto sem passo a passo leva à tela certa', () => {
    expect(buscar('como crio um cupom', TAREFAS, TELAS).telas[0]?.caminho).toBe('promocoes')
  })

  it('não inventa resposta para assunto que não existe', () => {
    expect(buscar('previsão do tempo amanhã', TAREFAS, TELAS)).toEqual({ tarefas: [], telas: [] })
    expect(buscar('como faço?', TAREFAS, TELAS)).toEqual({ tarefas: [], telas: [] })
  })
})
