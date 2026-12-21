// Link só de leitura do motoboy (ele não tem login). O dono gera, lista e revoga; o motoboy abre a
// página pública com o token. Token claro só na criação: o banco guarda o hash sha256. A leitura
// pública é sempre escopada ao motoboy do link (o token resolve loja e motoboy; nada vem do cliente).
// Nunca devolve telefone do cliente. O endereço, a referência e o troco aparecem só na corrida em
// andamento (pedido em `saiu_entrega`); depois da entrega, a lista da semana mostra só código, bairro, dia e hora.
import { comTransacao, consultar, consultarUm, sql, sqlBruto, type Executor, type Pool } from '@whaviso/shared/db'
import { hojeSp, TZ } from '@whaviso/shared/datas'
import { naoEncontrado, HttpError } from '../../shared/http_errors'
import { gerarToken, sha256Hex } from '../../shared/tokens'
import { calcularAcerto, mesesNoPeriodo, situacaoPagamento } from './calculo'
import * as repo from './repo'
import * as escrita from './repo_escrita'
import type { MotoboyLinkItemDto, MotoboyLinkPublicoDto } from './schemas'

export interface AtorLink {
  lojaId: string
  userId: string
}

interface LinhaLink {
  id: string
  criado_em: string
  expira_em: string
  revogado_em: string | null
  ultimo_acesso_em: string | null
  expirado: boolean
}

// Texto fixo do próprio código (nunca entrada do usuário).
const TS = (col: string) =>
  sqlBruto(`to_char(${col} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`)
const COLS = sql`id::text as id, ${TS('criado_em')} as criado_em, ${TS('expira_em')} as expira_em,
  ${TS('revogado_em')} as revogado_em, ${TS('ultimo_acesso_em')} as ultimo_acesso_em,
  (expira_em <= now()) as expirado`

function item(l: LinhaLink): MotoboyLinkItemDto {
  return {
    id: l.id,
    estado: l.revogado_em ? 'revogado' : l.expirado ? 'expirado' : 'ativo',
    criado_em: l.criado_em,
    expira_em: l.expira_em,
    revogado_em: l.revogado_em,
    ultimo_acesso_em: l.ultimo_acesso_em,
  }
}

/** Segunda a domingo da semana de `hoje` (dia de negócio em America/Sao_Paulo). */
export function semanaDe(hoje: string): { de: string; ate: string } {
  const base = Date.parse(`${hoje}T12:00:00Z`)
  const dow = new Date(base).getUTCDay() // 0 = domingo
  const desdeSegunda = (dow + 6) % 7
  const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10)
  return { de: iso(base - desdeSegunda * 86_400_000), ate: iso(base + (6 - desdeSegunda) * 86_400_000) }
}

const invalido = () =>
  new HttpError(404, 'link_invalido', 'Este link não existe. Peça um novo link a quem cuida da loja.')

export function criarServicoLinkMotoboy(pool: Pool) {
  async function evento(exec: Executor, a: AtorLink, tipo: string, linkId: string, extra: Record<string, unknown> = {}) {
    await escrita.registrarEvento(exec, {
      lojaId: a.lojaId, tipo, entidade: 'motoboy_link', entidadeId: linkId, detalhes: { user_id: a.userId, ...extra },
    })
  }

  // A ficha do motoboy no painel conhece a pessoa; o ledger conhece o motoboy. Aceita os dois ids.
  async function resolverMotoboy(lojaId: string, id: string): Promise<string> {
    const m = await consultarUm<{ id: string }>(
      pool,
      sql`select id::text as id from public.motoboys where loja_id = ${lojaId} and (id = ${id} or pessoa_id = ${id}) limit 1`,
    )
    if (!m) throw naoEncontrado('Motoboy não encontrado')
    return m.id
  }

  return {
    /** Gera o link. O token claro volta só aqui. */
    async criar(a: AtorLink, motoboyId: string, validadeDias: number) {
      motoboyId = await resolverMotoboy(a.lojaId, motoboyId)
      const token = gerarToken()
      const l = await comTransacao(pool, async (tx) => {
        const r = await consultarUm<LinhaLink>(
          tx,
          sql`insert into public.motoboy_links (loja_id, motoboy_id, token_hash, expira_em, criado_por_user_id)
              values (${a.lojaId}, ${motoboyId}, ${sha256Hex(token)},
                      now() + make_interval(days => ${validadeDias}), ${a.userId})
              returning ${COLS}`,
        )
        await evento(tx, a, 'motoboy_link.criado', r!.id, { motoboy_id: motoboyId, validade_dias: validadeDias })
        return r!
      })
      return { ...item(l), token }
    },

    async listar(a: AtorLink, motoboyId: string) {
      motoboyId = await resolverMotoboy(a.lojaId, motoboyId)
      const linhas = await consultar<LinhaLink>(
        pool,
        sql`select ${COLS} from public.motoboy_links
             where loja_id = ${a.lojaId} and motoboy_id = ${motoboyId}
             order by criado_em desc limit 20`,
      )
      return { itens: linhas.map(item) }
    },

    /** Revoga (muda o estado; nada é apagado). Idempotente. */
    async revogar(a: AtorLink, id: string) {
      const l = await comTransacao(pool, async (tx) => {
        const r = await consultarUm<LinhaLink>(
          tx,
          sql`update public.motoboy_links set revogado_em = coalesce(revogado_em, now())
               where id = ${id} and loja_id = ${a.lojaId}
              returning ${COLS}`,
        )
        if (!r) throw naoEncontrado('Link não encontrado')
        await evento(tx, a, 'motoboy_link.revogado', id)
        return r
      })
      return item(l)
    },

    /** Leitura pública: resolve o token (hash), exige link ativo e monta a semana do motoboy. */
    async lerPublico(token: string): Promise<MotoboyLinkPublicoDto> {
      const l = await consultarUm<{ id: string; loja_id: string; motoboy_id: string; expira_em: string; ok: boolean }>(
        pool,
        sql`select id::text as id, loja_id::text as loja_id, motoboy_id::text as motoboy_id,
                   ${TS('expira_em')} as expira_em,
                   (revogado_em is null and expira_em > now()) as ok
              from public.motoboy_links where token_hash = ${sha256Hex(token)}`,
      )
      // Token errado, expirado e revogado dão a mesma resposta: o link não diz qual dos casos é.
      if (!l || !l.ok) throw invalido()

      const { de, ate } = semanaDe(hojeSp())
      await comTransacao(pool, (tx) => escrita.materializarEntregasPeriodo(tx, l.loja_id, de, ate))
      const g = await repo.acertoDoMotoboy(pool, l.loja_id, l.motoboy_id, de, ate)
      if (!g) throw invalido()
      const { fixo, total } = calcularAcerto(g, mesesNoPeriodo(de, ate))
      const sit = situacaoPagamento(g)

      const entregas = await consultar<MotoboyLinkPublicoDto['entregas'][number]>(
        pool,
        sql`select p.codigo, to_char(lc.data, 'YYYY-MM-DD') as data,
                   to_char(coalesce(p.entregue_em, lc.criado_em) at time zone ${TZ}, 'HH24:MI') as hora,
                   e.bairro, lc.valor_centavos,
                   (p.entregue_em is not null and p.status in ('entregue', 'problema', 'cancelado')) as conta
              from public.motoboy_lancamentos lc
              join public.pedidos p on p.id = lc.pedido_id and p.loja_id = lc.loja_id
              left join public.enderecos e on e.id = p.endereco_id and e.loja_id = p.loja_id
             where lc.loja_id = ${l.loja_id} and lc.motoboy_id = ${l.motoboy_id} and lc.tipo = 'entrega'
               and lc.data between ${de}::date and ${ate}::date
             order by lc.data desc, hora desc, p.codigo`,
      )
      const emAndamento = await consultar<MotoboyLinkPublicoDto['em_andamento'][number]>(
        pool,
        sql`select p.codigo, e.bairro,
                   nullif(trim(concat_ws(', ', nullif(trim(concat_ws(' ', e.logradouro, e.numero)), ''), nullif(trim(e.complemento), ''))), '') as endereco,
                   nullif(trim(e.referencia), '') as referencia,
                   p.forma_pagamento, p.total_centavos,
                   case when p.forma_pagamento = 'dinheiro' and p.fiado_em is null then p.troco_para_centavos end as troco_para_centavos,
                   dn.situacao_pagamento, dn.falta_receber_centavos, dn.troco_centavos, dn.dinheiro_com_motoboy_centavos, dn.troco_insuficiente,
                   coalesce(p.valor_motoboy_centavos, z.valor_motoboy_centavos) as valor_centavos,
                   (p.status = 'problema') as problema,
                   (p.fiado_em is not null) as fiado
              from public.pedidos p
              left join public.enderecos e on e.id = p.endereco_id and e.loja_id = p.loja_id
              left join public.zonas_entrega z on z.id = p.zona_id and z.loja_id = p.loja_id
             cross join lateral public.dinheiro_do_pedido(p) dn
             where p.loja_id = ${l.loja_id} and p.motoboy_id = ${l.motoboy_id}
               and (p.status = 'saiu_entrega'
                    or (p.status = 'problema' and p.entregue_em is null
                        and exists (select 1 from public.corridas co where co.id = p.corrida_id and co.status = 'despachada')))
             order by p.corrida_id nulls last, p.ordem_parada nulls last, p.criado_em`,
      )
      const pagamentos = await consultar<{ periodo_inicio: string; periodo_fim: string; total_pago_centavos: number; pago_em: string }>(
        pool,
        sql`select to_char(periodo_inicio, 'YYYY-MM-DD') as periodo_inicio, to_char(periodo_fim, 'YYYY-MM-DD') as periodo_fim,
                   total_pago_centavos, ${TS('pago_em')} as pago_em
              from public.acertos_motoboy
             where loja_id = ${l.loja_id} and motoboy_id = ${l.motoboy_id} and status = 'pago'
               and not (periodo_fim < ${de}::date or periodo_inicio > ${ate}::date)
             order by periodo_inicio`,
      )
      const loja = await consultarUm<{ nome: string }>(pool, sql`select nome from public.lojas where id = ${l.loja_id}`)

      await consultar(pool, sql`update public.motoboy_links set ultimo_acesso_em = now() where id = ${l.id}`)

      return {
        motoboy_nome: g.motoboy_nome,
        loja_nome: loja?.nome ?? '',
        de,
        ate,
        expira_em: l.expira_em,
        em_andamento: emAndamento,
        entregas: entregas.map((x) => ({
          codigo: x.codigo, data: x.data, hora: x.hora, bairro: x.bairro, valor_centavos: x.valor_centavos, conta: x.conta,
        })),
        acerto: {
          regime_pagamento: g.regime_pagamento,
          qtd_entregas: g.qtd_entregas,
          entregas_centavos: g.entregas_centavos,
          fixo_centavos: fixo,
          ajustes_centavos: g.ajustes_centavos,
          total_centavos: total,
          a_pagar_centavos: sit.aPagar,
          pago: sit.pago,
          pagamentos,
        },
      }
    },
  }
}
