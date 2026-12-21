// Pagar uma conta com o dinheiro do caixa aberto (tema 33): uma ação só, numa transação.
// Marca a conta como paga e grava a sangria no caixa aberto. Nada fica pela metade: se o caixa
// estiver fechado, a conta continua a pagar. Dinheiro em centavos. Sem dado pessoal em log ou evento.
import { comTransacao, consultarUm, sql, type Pool } from '@whaviso/shared/db'
import { conflito, naoEncontrado } from '../../shared/http_errors'
import * as escrita from './repo_escrita'
import type { Ator } from './service'

/** Texto da sangria: o nome da conta, para o dono reconhecer a saída na conferência. */
const motivoDaSaida = (descricao: string): string => `Conta paga: ${descricao}`.slice(0, 200)

export async function pagarContaDoCaixa(pool: Pool, a: Ator, id: string, valorVisto: number): Promise<void> {
  await comTransacao(pool, async (tx) => {
    const c = await escrita.travarConta(tx, a.lojaId, id)
    if (!c) throw naoEncontrado('Conta não encontrada')
    if (c.status === 'pago') return
    if (c.valor_centavos !== valorVisto) {
      throw conflito('total_divergente', 'O valor da conta mudou; revise antes de pagar')
    }
    // Trava o caixa aberto: `fechar` toca a mesma linha, então a saída nunca cai num caixa fechado.
    const caixa = await consultarUm<{ id: string }>(
      tx,
      sql`select id from public.caixas where loja_id = ${a.lojaId} and status = 'aberto' for update`,
    )
    if (!caixa) {
      throw conflito('caixa_fechado', 'O caixa está fechado. Abra o caixa para pagar com o dinheiro dele')
    }
    const conta = await consultarUm<{ descricao: string }>(
      tx, sql`select descricao from public.contas_pagar where loja_id = ${a.lojaId} and id = ${id}`,
    )
    const mov = await consultarUm<{ id: string }>(
      tx,
      sql`insert into public.movimentos_caixa
            (loja_id, caixa_id, tipo, valor_centavos, motivo, criado_por_user_id, chave_idempotencia)
          values (${a.lojaId}, ${caixa.id}, 'sangria', ${valorVisto}, ${motivoDaSaida(conta?.descricao ?? 'conta a pagar')},
                  ${a.userId}, ${'conta_pagar:' + id})
          on conflict (loja_id, chave_idempotencia) where chave_idempotencia is not null do nothing
          returning id`,
    )
    await escrita.marcarContaPaga(tx, a.lojaId, id, a.userId)
    await escrita.registrarEvento(tx, {
      lojaId: a.lojaId, tipo: 'conta_pagar.paga', entidade: 'conta_pagar', entidadeId: id,
      detalhes: { user_id: a.userId, valor_centavos: valorVisto, saiu_do_caixa: true },
    })
    if (mov) {
      await escrita.registrarEvento(tx, {
        lojaId: a.lojaId, tipo: 'caixa.movimento', entidade: 'movimento_caixa', entidadeId: mov.id,
        detalhes: { user_id: a.userId, caixa_id: caixa.id, tipo: 'sangria', valor_centavos: valorVisto },
      })
    }
  })
}
