// Todo o conteúdo do Guia. Tela nova no Guia = um arquivo em conteudo/ e uma linha aqui.
import { CAIXA } from './conteudo/caixa'
import { CARDAPIO } from './conteudo/cardapio'
import { PEDIDOS } from './conteudo/pedidos'
import type { ConteudoTela, TarefaGuia } from './tipos'

export const CONTEUDO: readonly ConteudoTela[] = [PEDIDOS, CAIXA, CARDAPIO]
export const TAREFAS: readonly TarefaGuia[] = CONTEUDO.flatMap((c) => c.tarefas)

export const conteudoDaTela = (caminho: string) => CONTEUDO.find((c) => c.tela === caminho)
export const tarefaPorId = (id: string) => TAREFAS.find((t) => t.id === id)
