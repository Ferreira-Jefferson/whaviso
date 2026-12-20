// Regra do modulo: anonimizar o cliente final (titular) a pedido. A operadora informa loja e telefone;
// o cliente e achado pelo hash. Nome, telefone, documento e endereco viram texto neutro; os pedidos
// ficam (obrigacao fiscal e financeira). Nada de dado pessoal vai para log nem para o evento.
import { comTransacao, consultar, consultarUm, sql, type Pool } from '@whaviso/shared/db'
import type { AnonimizarClienteEntrada, AnonimizarClienteSaida } from '@whaviso/shared/contracts'
import { naoEncontrado, proibido, regraNegocio } from '../../shared/http_errors'
import type { Cifra } from './cripto'

export const NOME_ANONIMIZADO = 'Cliente anonimizado'
export const OBSERVACAO_ANONIMIZADA = 'Observação removida (LGPD)'
export const LOGRADOURO_ANONIMIZADO = 'Endereço removido (LGPD)'

export const PAYLOAD_ANONIMIZADO = '[removido (LGPD)]'

export interface Ator {
  operadorId: string
}

export function criarServicoLgpd(pool: Pool, cifra: Cifra) {
  return {
    /** Operador ativo do JWT. Falha fechada: sem operador ativo, 403. */
    async resolverAtor(userId: string): Promise<Ator> {
      const o = await consultarUm<{ id: string }>(
        pool,
        sql`select id from public.operadores where user_id = ${userId} and ativo`,
      )
      if (!o) throw proibido('Acesso restrito a operadores da plataforma')
      return { operadorId: o.id }
    },

    async anonimizarCliente(a: Ator, e: AnonimizarClienteEntrada): Promise<AnonimizarClienteSaida> {
      const e164 = cifra.normalizarTelefoneBR(e.telefone)
      if (!e164) throw regraNegocio('telefone_invalido', 'Telefone inválido')
      const hash = cifra.hashTelefone(e164)

      return comTransacao(pool, async (tx) => {
        const cliente = await consultarUm<{ id: string }>(
          tx,
          sql`select id from public.clientes
               where loja_id = ${e.loja_alvo_id} and telefone_hash = ${hash}
               for update`,
        )
        if (!cliente) throw naoEncontrado('Cliente não encontrado nessa loja')

        // O hash novo deriva do id do cliente: segue com 64 hex e único por loja, sem lembrar o número.
        await consultar(
          tx,
          sql`update public.clientes
                 set nome = ${NOME_ANONIMIZADO},
                     telefone_cifrado = null,
                     telefone_hash = encode(sha256(convert_to('anonimizado:' || id::text, 'utf8')), 'hex'),
                     documento_cifrado = null,
                     documento_resumo = null
               where id = ${cliente.id}`,
        )
        const ends = await consultar<{ id: string }>(
          tx,
          sql`update public.enderecos
                 set apelido = null, logradouro = ${LOGRADOURO_ANONIMIZADO}, numero = null,
                     complemento = null, bairro = null, cidade = null, uf = null, cep = null,
                     referencia = null, lat = null, lng = null
               where cliente_id = ${cliente.id}
           returning id`,
        )
        // Texto que o cliente digitou: mensagens de entrada e de saída (via função restrita, a api não faz UPDATE em
        // mensagens), contexto do fluxo da conversa e observação livre dos pedidos. As linhas ficam.
        await consultar(
          tx,
          sql`select public.anonimizar_mensagens_cliente(${e.loja_alvo_id}, ${cliente.id})`,
        )
        // Fila de envio: o texto já enviado (ou os campos do template) pode citar nome e endereço. Mascara o
        // payload; o que ainda não saiu é cancelado, porque o titular não recebe mais mensagem.
        await consultar(
          tx,
          sql`update public.envios
                 set payload = (payload - 'texto' - 'variaveis')
                               || jsonb_build_object('removido_lgpd', true)
                               || case when payload ? 'texto' then jsonb_build_object('texto', ${PAYLOAD_ANONIMIZADO}::text) else '{}'::jsonb end,
                     status = case when status in ('agendado', 'processando') then 'cancelado'::status_envio else status end
               where loja_id = ${e.loja_alvo_id} and cliente_id = ${cliente.id}`,
        )
        await consultar(
          tx,
          sql`update public.conversas set contexto = '{}'::jsonb where cliente_id = ${cliente.id}`,
        )
        await consultar(
          tx,
          sql`update public.pedidos
                 set observacao = case when observacao is null then null else ${OBSERVACAO_ANONIMIZADA} end
               where cliente_id = ${cliente.id}`,
        )
        const pedidos = await consultarUm<{ n: number }>(
          tx,
          sql`select count(*)::int as n from public.pedidos where cliente_id = ${cliente.id}`,
        )
        await consultar(
          tx,
          sql`insert into public.eventos (loja_id, tipo, entidade, entidade_id, ator, detalhes)
              values (${e.loja_alvo_id}, 'cliente.anonimizado', 'cliente', ${cliente.id}, 'operador',
                      ${JSON.stringify({ operador_id: a.operadorId, motivo: e.motivo })}::jsonb)`,
        )
        return {
          cliente_id: cliente.id,
          enderecos_anonimizados: ends.length,
          pedidos_mantidos: pedidos?.n ?? 0,
        }
      })
    },
  }
}
