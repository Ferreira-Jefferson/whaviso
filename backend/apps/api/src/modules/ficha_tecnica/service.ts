// Regra do modulo ficha_tecnica. Sem acesso HTTP aqui; erros de dominio via shared/http_errors.
// Nenhum dado sensivel vai a log. A ficha guarda quantidade fisica; o custo (centavos) e so calculado
// na leitura a partir do custo unitario do insumo.
import { comTransacao, type Executor, type Pool } from '@whaviso/shared/db'
import { naoEncontrado, regraNegocio } from '../../shared/http_errors'
import * as repo from './repo'
import type { FichaTecnicaEntrada } from './schemas'

export interface Ator {
  lojaId: string
  userId: string
}

/**
 * Custo e margem de UMA unidade do item (funcao pura, testavel sem banco). Cada linha custa
 * quantidade x custo unitario do insumo, arredondado ao centavo. Insumo sem custo informado nao
 * entra na soma e e contado em `insumos_sem_custo` (o dono ve que o custo esta incompleto).
 */
export function calcularCustoFicha(
  linhas: readonly repo.LinhaFichaComCusto[],
  precoCentavos: number,
) {
  let total = 0
  let semCusto = 0
  const saida = linhas.map((l) => {
    const unit = l.custo_unitario_centavos
    if (unit === null) {
      semCusto += 1
      return { ...l, custo_centavos: null }
    }
    const custo = Math.round(l.quantidade * unit)
    total += custo
    return { ...l, custo_centavos: custo }
  })
  const temMargem = linhas.length > 0 && precoCentavos > 0
  const margem = temMargem ? precoCentavos - total : null
  return {
    linhas: saida.map((l) => ({
      insumo_id: l.insumo_id,
      quantidade: l.quantidade,
      custo_unitario_centavos: l.custo_unitario_centavos,
      custo_centavos: l.custo_centavos,
    })),
    preco_centavos: precoCentavos,
    custo_total_centavos: total,
    insumos_sem_custo: semCusto,
    margem_centavos: margem,
    margem_percentual: margem === null ? null : Math.round((margem / precoCentavos) * 1000) / 10,
  }
}

/**
 * Custo e lucro de UMA unidade vendida em cada opcao de tamanho (funcao pura). Preco = preco do
 * item + preco da opcao; custo = custo da ficha x multiplicador da opcao, ao centavo.
 */
export function calcularTamanhos(
  tamanhos: readonly repo.TamanhoDoItem[],
  precoItemCentavos: number,
  custoFichaCentavos: number,
  temLinhas: boolean,
) {
  return tamanhos.map((t) => {
    const preco = precoItemCentavos + t.preco_opcao_centavos
    const custo = Math.round(custoFichaCentavos * t.multiplicador)
    const lucro = temLinhas && preco > 0 ? preco - custo : null
    return {
      opcao_id: t.opcao_id,
      grupo_nome: t.grupo_nome,
      nome: t.nome,
      preco_opcao_centavos: t.preco_opcao_centavos,
      multiplicador: t.multiplicador,
      preco_centavos: preco,
      custo_centavos: custo,
      lucro_centavos: lucro,
      margem_percentual: lucro === null ? null : Math.round((lucro / preco) * 1000) / 10,
    }
  })
}

export function criarServicoFichaTecnica(pool: Pool) {
  async function exigirItem(exec: Executor, a: Ator, itemId: string): Promise<void> {
    if (!(await repo.itemDaLoja(exec, a.lojaId, itemId))) {
      throw naoEncontrado('Item não encontrado')
    }
  }

  async function montarFicha(exec: Executor, a: Ator, itemId: string) {
    const [linhas, preco, tamanhos] = await Promise.all([
      repo.linhasComCusto(exec, a.lojaId, itemId),
      repo.precoDoItem(exec, a.lojaId, itemId),
      repo.tamanhosDoItem(exec, a.lojaId, itemId),
    ])
    const ficha = calcularCustoFicha(linhas, preco ?? 0)
    return {
      item_id: itemId,
      ...ficha,
      tamanhos: calcularTamanhos(tamanhos, preco ?? 0, ficha.custo_total_centavos, linhas.length > 0),
    }
  }

  return {
    /** Ficha vigente (linhas ativas) do item. 404 se o item nao e da loja. */
    async obter(a: Ator, itemId: string) {
      await exigirItem(pool, a, itemId)
      return montarFicha(pool, a, itemId)
    },

    /** Substitui a ficha do item pela lista informada (upsert + remocao logica do que saiu). */
    async definir(a: Ator, itemId: string, entrada: FichaTecnicaEntrada) {
      const insumoIds = entrada.linhas.map((l) => l.insumo_id)
      return comTransacao(pool, async (cx) => {
        await exigirItem(cx, a, itemId)
        if (insumoIds.length > 0) {
          const validos = await repo.contarInsumosDaLoja(cx, a.lojaId, insumoIds)
          if (validos !== insumoIds.length) {
            throw regraNegocio('insumo_invalido', 'Um ou mais insumos não pertencem a loja')
          }
        }
        const multiplicadores = entrada.multiplicadores
        if (multiplicadores) {
          const opcaoIds = multiplicadores.map((m) => m.opcao_id)
          if ((await repo.contarOpcoesDaLoja(cx, a.lojaId, opcaoIds)) !== opcaoIds.length) {
            throw regraNegocio('opcao_invalida', 'Uma ou mais opções não pertencem à loja')
          }
        }
        for (const l of entrada.linhas) {
          await repo.salvarLinha(cx, a.lojaId, itemId, l.insumo_id, l.quantidade)
        }
        await repo.desativarForaDe(cx, a.lojaId, itemId, insumoIds)
        if (multiplicadores) {
          for (const m of multiplicadores) {
            await repo.salvarMultiplicador(cx, a.lojaId, itemId, m.opcao_id, m.multiplicador)
          }
          await repo.desativarMultiplicadoresForaDe(cx, a.lojaId, itemId, multiplicadores.map((m) => m.opcao_id))
        }
        await repo.registrarEvento(cx, {
          lojaId: a.lojaId,
          itemId,
          userId: a.userId,
          qtdLinhas: insumoIds.length,
        })
        return montarFicha(cx, a, itemId)
      })
    },
  }
}
export type ServicoFichaTecnica = ReturnType<typeof criarServicoFichaTecnica>

/**
 * Baixa de estoque por venda de UMA unidade logica do item (funcao pura; recebe o executor, que
 * pode ser o client de uma transacao do chamador). Para cada linha ATIVA da ficha do item:
 * consumo = quantidade_por_unidade * quantidade_vendida; decrementa o insumo sem deixar negativo e
 * registra o movimento 'consumo'. Idempotente por (pedido_id, insumo_id): reexecutar o mesmo
 * pedido nao da baixa em dobro. Nao importa o modulo estoque_insumos: escreve por SQL direto,
 * respeitando os grants do role do `exec`.
 */
export async function darBaixaPorVenda(
  exec: Executor,
  p: { item_id: string; loja_id: string; quantidade_vendida: number; pedido_id: string },
): Promise<{ baixados: number; jaRegistrados: number }> {
  const linhas = await repo.linhasAtivas(exec, p.loja_id, p.item_id)
  const linhasBaixa = linhas.map((l) => ({
    insumoId: l.insumo_id,
    consumo: l.quantidade * p.quantidade_vendida,
  }))
  const baixados = await repo.baixarConsumo(exec, {
    lojaId: p.loja_id,
    pedidoId: p.pedido_id,
    linhas: linhasBaixa,
  })
  const jaRegistrados = linhasBaixa.length - baixados
  return { baixados, jaRegistrados }
}
