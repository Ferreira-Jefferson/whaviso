// Acesso a dados do motoboy da conta. SQL parametrizado via @whaviso/shared/db. Toda leitura filtra
// pelas lojas que o USUARIO enxerga (escopo), nunca por loja vinda do cliente. Nunca seleciona
// telefone nem Pix em claro: a copia entre lojas roda no proprio banco (INSERT ... SELECT).
import { consultar, consultarUm, sql, type Executor } from '@whaviso/shared/db'

export interface LinhaGrupo {
  grupo_id: string
  nome: string
  veiculo: 'moto' | 'bicicleta' | 'carro' | 'a_pe'
  loja_id: string
  loja_nome: string
  motoboy_id: string
  pessoa_id: string | null
  ativo: boolean
}

/** Linhas de motoboys (uma por loja) das lojas visiveis, com a identidade da conta. */
export function listarLinhas(ex: Executor, lojaIds: string[]) {
  return consultar<LinhaGrupo>(
    ex,
    sql`select mc.id as grupo_id, mc.nome, m.veiculo, m.loja_id, l.nome as loja_nome,
               m.id as motoboy_id, m.pessoa_id, m.ativo
          from public.motoboys m
          join public.motoboys_conta mc on mc.id = m.motoboy_conta_id
          join public.lojas l on l.id = m.loja_id
         where m.loja_id = any(${lojaIds}::uuid[])
         order by mc.nome, mc.id, l.nome, m.id`,
  )
}

export function lojasDoEscopo(ex: Executor, lojaIds: string[]) {
  return consultar<{ id: string; nome: string }>(
    ex,
    sql`select id, nome from public.lojas where id = any(${lojaIds}::uuid[]) and ativo order by nome, id`,
  )
}

/** Linhas (todas as lojas, mesmo as que o usuario nao ve) de um grupo da conta do usuario. */
export function linhasDoGrupo(ex: Executor, grupoId: string, contaId: string) {
  return consultar<{ motoboy_id: string; loja_id: string; ativo: boolean; pessoa_id: string | null }>(
    ex,
    sql`select m.id as motoboy_id, m.loja_id, m.ativo, m.pessoa_id
          from public.motoboys m
          join public.motoboys_conta mc on mc.id = m.motoboy_conta_id
         where mc.id = ${grupoId} and mc.conta_id = ${contaId}
         order by m.id`,
  )
}

/**
 * Motoboys ativos de uma loja (ordem fixa por grupo, para travar sem deadlock). Quem trocou de cargo
 * fica de fora: vem como funcionário, e trazer os dois criaria a mesma pessoa duas vezes.
 */
export function ativosDaLoja(ex: Executor, lojaId: string) {
  return consultar<{ grupo_id: string; motoboy_id: string; pessoa_id: string | null; nome: string }>(
    ex,
    sql`select m.motoboy_conta_id as grupo_id, m.id as motoboy_id, m.pessoa_id, m.nome
          from public.motoboys m
          left join public.pessoas p on p.id = m.pessoa_id
          left join public.cargos c on c.id = p.cargo_id
         where m.loja_id = ${lojaId} and m.ativo and (p.id is null or c.chave = 'motoboy')
         order by m.motoboy_conta_id`,
  )
}

/** Todos os motoboys de uma loja, inclusive os desativados (para não repetir cadastro). */
export function cadastradosNaLoja(ex: Executor, lojaId: string) {
  return consultar<{ grupo_id: string; nome: string }>(
    ex,
    sql`select motoboy_conta_id as grupo_id, nome from public.motoboys where loja_id = ${lojaId}`,
  )
}

export function cargoMotoboyId(ex: Executor) {
  return consultarUm<{ id: string }>(
    ex,
    sql`select id from public.cargos where chave = 'motoboy' and loja_id is null`,
  )
}

/** Trava o grupo (serializa vincular/unir/separar do mesmo motoboy). */
export function travarGrupo(ex: Executor, grupoId: string, contaId: string) {
  return consultarUm<{ id: string; nome: string }>(
    ex,
    sql`select id, nome from public.motoboys_conta where id = ${grupoId} and conta_id = ${contaId} for update`,
  )
}

/** Cria a pessoa (cargo motoboy) na loja de destino, copiando nome, telefone cifrado e observacoes. */
export function copiarPessoa(ex: Executor, origemPessoaId: string | null, nome: string, destinoLojaId: string, cargoId: string) {
  return consultarUm<{ id: string }>(
    ex,
    sql`insert into public.pessoas (loja_id, nome, cargo_id, telefone_cifrado, observacoes)
        select ${destinoLojaId}, ${nome}, ${cargoId}, p.telefone_cifrado, p.observacoes
          from (select 1) base
          left join public.pessoas p on p.id = ${origemPessoaId}::uuid
        returning id`,
  )
}

/**
 * Cria a linha de entrega na loja de destino, na mesma identidade, copiando veículo, placa e Pix.
 * O regime NÃO vem junto: diária e fixo mensal são de uma loja só. Copiados, o acerto da conta
 * somaria o mesmo fixo uma vez por loja. A linha nova nasce recebendo por entrega.
 */
export function copiarMotoboy(
  ex: Executor, origemMotoboyId: string, destinoLojaId: string, destinoPessoaId: string, grupoId: string,
) {
  return consultarUm<{ id: string }>(
    ex,
    sql`insert into public.motoboys
          (loja_id, pessoa_id, nome, veiculo, placa, pix_tipo, pix_hash, pix_cifrado, motoboy_conta_id)
        select ${destinoLojaId}, ${destinoPessoaId}, o.nome, o.veiculo, o.placa, o.pix_tipo, o.pix_hash,
               o.pix_cifrado, ${grupoId}
          from public.motoboys o where o.id = ${origemMotoboyId}
        returning id`,
  )
}

/** Reativa a linha (e a pessoa) de uma loja onde o motoboy ja atendeu. */
export async function reativar(ex: Executor, motoboyId: string) {
  await consultar(ex, sql`update public.motoboys set ativo = true where id = ${motoboyId}`)
  await consultar(
    ex,
    sql`update public.pessoas set ativo = true
         where id = (select pessoa_id from public.motoboys where id = ${motoboyId})`,
  )
}

/** Desativa a linha (e a pessoa) de uma loja. Não apaga nada: histórico e acerto seguem. */
export async function desativar(ex: Executor, motoboyId: string) {
  await consultar(ex, sql`update public.motoboys set ativo = false where id = ${motoboyId}`)
  await consultar(
    ex,
    sql`update public.pessoas set ativo = false
         where id = (select pessoa_id from public.motoboys where id = ${motoboyId})`,
  )
}

/** Move todas as linhas do grupo `de` para o grupo `para` (une dois cadastros da mesma pessoa). */
export function moverLinhas(ex: Executor, de: string, para: string) {
  return consultar(ex, sql`update public.motoboys set motoboy_conta_id = ${para} where motoboy_conta_id = ${de}`)
}

/** Cria uma identidade nova e muda a linha para ela (separar). */
export async function separarLinha(ex: Executor, motoboyId: string, contaId: string, nome: string) {
  const novo = await consultarUm<{ id: string }>(
    ex,
    sql`insert into public.motoboys_conta (conta_id, nome) values (${contaId}, ${nome}) returning id`,
  )
  await consultar(ex, sql`update public.motoboys set motoboy_conta_id = ${novo!.id} where id = ${motoboyId}`)
  return novo!.id
}

export async function registrarEvento(
  ex: Executor,
  e: { lojaId: string; tipo: string; entidadeId: string; detalhes: Record<string, unknown> },
) {
  await consultar(
    ex,
    sql`insert into public.eventos (loja_id, tipo, entidade, entidade_id, ator, detalhes)
        values (${e.lojaId}, ${e.tipo}, 'motoboy_conta', ${e.entidadeId}, 'loja', ${JSON.stringify(e.detalhes)}::jsonb)`,
  )
}
