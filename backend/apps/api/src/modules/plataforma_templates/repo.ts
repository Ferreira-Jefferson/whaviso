// Acesso a dados do modulo: so a tabela `templates` (escrita) e `lojas` (nome, leitura). SQL sempre
// parametrizado com sql`...`, colunas explicitas.
import { consultar, consultarUm, sql, type Executor } from '@whaviso/shared/db'
import type { PlataformaTemplateDTO, PlataformaTemplateNovo } from './schemas'

const COLS = sql`t.id, t.loja_id, l.nome as loja_nome, t.chave, t.nome_meta, t.idioma,
  coalesce(t.nome_legivel, t.nome_meta) as nome_legivel, t.categoria_meta, t.preco_envio_centavos,
  coalesce(t.conteudo->>'texto', '') as texto, t.variaveis, t.status_meta::text as status_meta, t.ativo,
  to_char(t.criado_em at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') as criado_em`

/** Templates de campanha (categoria MARKETING), do padrao da plataforma e de todas as lojas. */
export function listar(exec: Executor): Promise<PlataformaTemplateDTO[]> {
  return consultar<PlataformaTemplateDTO>(exec, sql`
    select ${COLS}
      from public.templates t
      left join public.lojas l on l.id = t.loja_id
     where t.categoria_meta = 'MARKETING'
     order by t.loja_id nulls first, t.chave, t.versao desc`)
}

export function buscar(exec: Executor, id: string): Promise<PlataformaTemplateDTO | null> {
  return consultarUm<PlataformaTemplateDTO>(exec, sql`
    select ${COLS}
      from public.templates t
      left join public.lojas l on l.id = t.loja_id
     where t.id = ${id} and t.categoria_meta = 'MARKETING'`)
}

export async function lojaExiste(exec: Executor, lojaId: string): Promise<boolean> {
  const r = await consultarUm<{ id: string }>(exec, sql`select id from public.lojas where id = ${lojaId}`)
  return r !== null
}

export async function criar(exec: Executor, d: PlataformaTemplateNovo, ativo: boolean): Promise<string> {
  const r = await consultarUm<{ id: string }>(exec, sql`
    insert into public.templates (loja_id, chave, nome_meta, idioma, nome_legivel, categoria_meta, preco_envio_centavos,
                                  conteudo, variaveis, status_meta, ativo)
    values (${d.loja_id}, ${d.chave}, ${d.nome_meta}, ${d.idioma}, ${d.nome_legivel}, ${d.categoria_meta},
            ${d.preco_envio_centavos},
            ${JSON.stringify({ texto: d.texto })}::jsonb, ${JSON.stringify(d.variaveis)}::jsonb,
            ${d.status_meta}::status_meta_template, ${ativo})
    returning id`)
  return r!.id
}

/** Desativa o template ativo da mesma chave e escopo (so um ativo por chave). */
export async function desativarAtivoDaChave(
  exec: Executor, lojaId: string | null, chave: string, exceto: string | null,
): Promise<void> {
  await consultar(exec, sql`
    update public.templates set ativo = false
     where chave = ${chave} and ativo
       and loja_id is not distinct from ${lojaId}::uuid
       and (${exceto}::uuid is null or id <> ${exceto}::uuid)
    returning id`)
}

export async function mudar(
  exec: Executor, id: string, d: { status_meta?: string; ativo?: boolean },
): Promise<void> {
  await consultar(exec, sql`
    update public.templates
       set status_meta = coalesce(${d.status_meta ?? null}::status_meta_template, status_meta),
           ativo = coalesce(${d.ativo ?? null}::boolean, ativo)
     where id = ${id}
    returning id`)
}
