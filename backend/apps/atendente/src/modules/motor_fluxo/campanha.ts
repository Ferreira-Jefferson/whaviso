// Pedido do cliente para parar (ou voltar a receber) campanhas. Regra determinística sobre a mensagem
// inteira: a frase que fala de promoções vale sempre; "sair" e "parar" soltos só valem quando o
// cliente está respondendo a uma campanha e não há pedido sendo montado.
import { consultar, consultarUm, sql, type Executor } from '@whaviso/shared/db'

export type PedidoCampanha = 'sair' | 'sair_curto' | 'voltar'

const CURTAS = new Set(['sair', 'sai', 'parar', 'pare', 'stop'])
// Literais sem acento de propósito: a mensagem do cliente é normalizada antes de comparar.
const SAIR = [
  /^descadastrar( me)?$/,
  /^(parar|pare|para) (de (me )?(enviar|mandar) |com )?((as|essas) )?(promocao|promocoes|oferta|ofertas|propaganda|propagandas|campanha|campanhas)$/,
  /^(quero )?(sair|me tira|me tirar|me remove|me remover) d(a|as) (lista( de (promocao|promocoes|oferta|ofertas|propaganda|propagandas|campanha|campanhas))?|(promocao|promocoes|oferta|ofertas|propaganda|propagandas|campanha|campanhas))$/,
  /^(eu )?nao quero (mais )?(receber )?(mais )?((as|essas|suas) )?((promocao|promocoes|oferta|ofertas|propaganda|propagandas|campanha|campanhas)|mensagens)$/,
  /^nao (me )?(mande|manda|envie|envia) mais ((as|essas) )?((promocao|promocoes|oferta|ofertas|propaganda|propagandas|campanha|campanhas)|mensagens)$/,
]
const VOLTAR = /^(quero )?(voltar a )?(receber )?((as|suas) )?promocoes$/

export const MENSAGEM_SAIU =
  'Pronto, você não vai mais receber nossas promoções. Os avisos dos seus pedidos continuam. Para voltar, responda QUERO PROMOÇÕES.'
export const MENSAGEM_VOLTOU = 'Pronto, você voltou a receber nossas promoções. Para parar, responda PARAR PROMOÇÕES.'

function normalizar(frase: string): string {
  return frase
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\bpor favor\b|\bpfv?\b/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function pedidoDeCampanha(tipo: string, conteudo: string | null): PedidoCampanha | null {
  if (tipo !== 'texto' || !conteudo) return null
  const frase = normalizar(conteudo)
  if (CURTAS.has(frase)) return 'sair_curto'
  if (SAIR.some((r) => r.test(frase))) return 'sair'
  return VOLTAR.test(frase) ? 'voltar' : null
}

/** A última mensagem que o cliente recebeu da loja foi de uma campanha, nos últimos 7 dias. */
export async function respondeACampanha(tx: Executor, lojaId: string, clienteId: string): Promise<boolean> {
  const r = await consultarUm<{ campanha: boolean }>(
    tx,
    sql`select coalesce(dedupe_chave like 'campanha:%', false) as campanha
          from public.envios
         where loja_id = ${lojaId} and cliente_id = ${clienteId}
           and status not in ('cancelado', 'falhou')
           and (enviado_em is not null or coalesce(dedupe_chave, '') not like 'campanha:%')
           and coalesce(enviado_em, criado_em) >= now() - interval '7 days'
         order by coalesce(enviado_em, criado_em) desc
         limit 1`,
  )
  return r?.campanha === true
}

/** Houve conversa de atendimento há pouco: um carrinho aberto ainda está sendo montado. */
export async function conversouHaPouco(tx: Executor, lojaId: string, clienteId: string): Promise<boolean> {
  const r = await consultarUm<{ id: string }>(
    tx,
    sql`select id from public.envios
         where loja_id = ${lojaId} and cliente_id = ${clienteId}
           and coalesce(dedupe_chave, '') not like 'campanha:%'
           and criado_em >= now() - interval '3 hours'
         limit 1`,
  )
  return r !== null
}

export async function estaForaDasCampanhas(tx: Executor, clienteId: string): Promise<boolean> {
  const r = await consultarUm<{ fora: boolean }>(
    tx,
    sql`select opt_out_marketing as fora from public.cliente_consentimento where cliente_id = ${clienteId}`,
  )
  return r?.fora === true
}

/** Grava a escolha do cliente e a auditoria (sem dado pessoal). */
export async function gravarConsentimento(tx: Executor, lojaId: string, clienteId: string, sair: boolean): Promise<void> {
  await consultar(
    tx,
    sql`insert into public.cliente_consentimento
          (loja_id, cliente_id, opt_out_marketing, opt_out_em, opt_in_em, origem)
        values (${lojaId}, ${clienteId}, ${sair},
                ${sair ? sql`now()` : sql`null`}, ${sair ? sql`null` : sql`now()`}, 'cliente_whatsapp')
        on conflict (cliente_id) do update set
          opt_out_marketing = excluded.opt_out_marketing,
          opt_out_em = coalesce(excluded.opt_out_em, cliente_consentimento.opt_out_em),
          opt_in_em = coalesce(excluded.opt_in_em, cliente_consentimento.opt_in_em),
          origem = excluded.origem, motivo = null, atualizado_por_user_id = null`,
  )
  await consultar(
    tx,
    sql`insert into public.eventos (loja_id, tipo, entidade, entidade_id, ator, detalhes)
        values (${lojaId}, 'cliente.consentimento_alterado', 'cliente', ${clienteId}, 'cliente',
                ${JSON.stringify({ opt_out_marketing: sair })}::jsonb)`,
  )
}
