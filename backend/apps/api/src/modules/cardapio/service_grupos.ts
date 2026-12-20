// Regras de grupos de opcoes e opcoes. Sem acesso HTTP; erros de dominio via shared/http_errors.
import { comTransacao, consultar, consultarUm, sql, type Executor, type Pool } from '@whaviso/shared/db'
import { naoEncontrado, regraNegocio } from '../../shared/http_errors'
import { grupoSaida, opcaoSaida } from './mapeadores'
import {
  gruposDependentes,
  listarGrupos,
  listarOpcoes,
  obterGrupo,
  obterOpcao,
  opcoesDoGrupo,
  type GrupoRow,
  type OpcaoRow,
} from './repo'
import {
  auditar,
  gravarGrupo,
  gravarOpcao,
  inserirGrupo,
  inserirOpcao,
  reordenar,
  reordenarOpcoes,
} from './repo_escrita'
import type {
  GrupoAtualizar,
  GrupoCriar,
  GrupoSaida,
  Impacto,
  OpcaoAtualizar,
  OpcaoCriar,
  OpcaoSaida,
} from './schemas'

export type GrupoMutacao = GrupoSaida & { impactos: Impacto[] }
export type OpcaoMutacao = OpcaoSaida & { impactos: Impacto[] }

const agora = (): Date => new Date()

/** Limites coerentes entre si, com as opcoes ativas e com `padrao`. */
export function validarGrupo(g: GrupoRow, opcoes: readonly OpcaoRow[]): void {
  if (g.obrigatorio && g.min_escolhas < 1) {
    throw regraNegocio('grupo_obrigatorio_sem_minimo', 'Grupo obrigatório exige mínimo de 1 escolha')
  }
  if (g.max_escolhas !== null && g.max_escolhas < Math.max(g.min_escolhas, 1)) {
    throw regraNegocio('grupo_limites_invalidos', 'O máximo de escolhas não pode ser menor que o mínimo')
  }
  const ativas = opcoes.filter((o) => o.ativo)
  if (ativas.length > 0 && g.min_escolhas > ativas.length) {
    throw regraNegocio('grupo_minimo_maior_que_opcoes', 'O mínimo de escolhas excede o número de opções ativas')
  }
  const padroes = ativas.filter((o) => o.padrao).length
  if (g.max_escolhas !== null && padroes > g.max_escolhas) {
    throw regraNegocio('padrao_excede_maximo', 'Há mais opções padrão do que o máximo de escolhas')
  }
}

/** `aplica_a_opcao_id` so aceita opcao de grupo do tipo tamanho da MESMA loja (e grupo nao-tamanho). */
async function validarAplicaA(
  exec: Executor,
  lojaId: string,
  g: Pick<GrupoRow, 'tipo' | 'aplica_a_opcao_id'>,
): Promise<void> {
  if (g.aplica_a_opcao_id === null) return
  if (g.tipo === 'tamanho') {
    throw regraNegocio('aplica_a_opcao_invalida', 'Grupo de tamanho não pode depender de outra opção')
  }
  const opcao = await obterOpcao(exec, lojaId, g.aplica_a_opcao_id)
  const dono = opcao ? await obterGrupo(exec, lojaId, opcao.grupo_id) : null
  if (!dono || dono.tipo !== 'tamanho') {
    throw regraNegocio('aplica_a_opcao_invalida', 'aplica_a_opcao_id deve ser uma opção de um grupo de tamanho da loja')
  }
}

async function dependentes(exec: Executor, lojaId: string, opcaoIds: readonly string[]): Promise<Impacto[]> {
  return gruposDependentes(exec, lojaId, opcaoIds)
}

export async function listarGruposComOpcoes(pool: Pool, lojaId: string): Promise<GrupoSaida[]> {
  const [grupos, opcoes] = await Promise.all([listarGrupos(pool, lojaId), listarOpcoes(pool, lojaId)])
  const t = agora()
  return grupos.map((g) =>
    grupoSaida(
      g,
      opcoes.filter((o) => o.grupo_id === g.id),
      t,
    ),
  )
}

export async function criarGrupo(pool: Pool, lojaId: string, e: GrupoCriar): Promise<GrupoMutacao> {
  return comTransacao(pool, async (tx) => {
    const base = {
      nome: e.nome,
      tipo: e.tipo,
      obrigatorio: e.obrigatorio,
      min_escolhas: e.min_escolhas ?? (e.obrigatorio ? 1 : 0),
      // Tamanho é escolha única: o máximo é sempre 1, mesmo que o dono não preencha.
      max_escolhas: e.tipo === 'tamanho' ? 1 : e.max_escolhas,
      aplica_a_opcao_id: e.aplica_a_opcao_id,
    }
    const provisorio: GrupoRow = { ...base, id: '', ativo: true, ordem: e.ordem ?? 0 }
    const provOpcoes = e.opcoes.map((o, i) => ({ padrao: o.padrao, ativo: true, ordem: i })) as OpcaoRow[]
    validarGrupo(provisorio, provOpcoes)
    await validarAplicaA(tx, lojaId, base)

    const id = await inserirGrupo(tx, lojaId, { ...base, ordem: e.ordem })
    for (const o of e.opcoes) await inserirOpcao(tx, lojaId, id, o)
    await auditar(tx, lojaId, 'cardapio.grupo_alterado', 'grupo', id, { acao: 'criado' })
    return { ...(await montarGrupo(tx, lojaId, id)), impactos: [] }
  })
}

async function montarGrupo(exec: Executor, lojaId: string, id: string): Promise<GrupoSaida> {
  const g = await obterGrupo(exec, lojaId, id)
  if (!g) throw naoEncontrado()
  return grupoSaida(g, await opcoesDoGrupo(exec, lojaId, id), agora())
}

export async function atualizarGrupo(
  pool: Pool,
  lojaId: string,
  id: string,
  p: GrupoAtualizar,
): Promise<GrupoMutacao> {
  return comTransacao(pool, async (tx) => {
    const atual = await obterGrupo(tx, lojaId, id)
    if (!atual) throw naoEncontrado()
    const arq = await consultarUm<{ arquivado: boolean }>(
      tx,
      sql`select arquivado_em is not null as arquivado from public.grupos_opcoes where loja_id = ${lojaId} and id = ${id}`,
    )
    if (arq?.arquivado) throw naoEncontrado()
    const opcoes = await opcoesDoGrupo(tx, lojaId, id)
    const novo: GrupoRow = {
      ...atual,
      nome: p.nome ?? atual.nome,
      tipo: p.tipo ?? atual.tipo,
      obrigatorio: p.obrigatorio ?? atual.obrigatorio,
      min_escolhas: p.min_escolhas ?? atual.min_escolhas,
      max_escolhas: p.max_escolhas === undefined ? atual.max_escolhas : p.max_escolhas,
      aplica_a_opcao_id: p.aplica_a_opcao_id === undefined ? atual.aplica_a_opcao_id : p.aplica_a_opcao_id,
      ativo: p.ativo ?? atual.ativo,
      ordem: p.ordem ?? atual.ordem,
    }
    if (novo.tipo === 'tamanho') novo.max_escolhas = 1
    // Marcar obrigatorio sem informar o minimo sobe o minimo para 1 (o banco exige).
    if (p.obrigatorio === true && p.min_escolhas === undefined && novo.min_escolhas < 1) novo.min_escolhas = 1

    validarGrupo(novo, opcoes)
    await validarAplicaA(tx, lojaId, novo)

    const ids = opcoes.map((o) => o.id)
    const deps = await dependentes(tx, lojaId, ids)
    if (atual.tipo === 'tamanho' && novo.tipo !== 'tamanho' && deps.length > 0) {
      throw regraNegocio('grupo_tamanho_referenciado', 'Há grupos de adicional que dependem das opções deste tamanho')
    }
    await gravarGrupo(tx, lojaId, novo)
    await auditar(tx, lojaId, 'cardapio.grupo_alterado', 'grupo', id, {
      acao: 'atualizado',
      campos: Object.keys(p),
    })
    // Desativar um tamanho deixa os add-ons presos a ele inalcancaveis: avisa, nao bloqueia.
    const impactos = atual.ativo && !novo.ativo ? deps : []
    return { ...(await montarGrupo(tx, lojaId, id)), impactos }
  })
}

/**
 * Arquiva um grupo (o dono vê "apagar"): ele sai das listas e fica desligado, mas a linha continua no
 * banco, então pedidos, comandas e ficha técnica antigos seguem lendo o grupo. Só recusa quando outro
 * grupo ainda ativo usa as opções dele como base (adicional de tamanho).
 */
export async function arquivarGrupo(pool: Pool, lojaId: string, id: string): Promise<void> {
  await comTransacao(pool, async (tx) => {
    const atual = await obterGrupo(tx, lojaId, id)
    if (!atual) throw naoEncontrado()
    const ids = (await opcoesDoGrupo(tx, lojaId, id)).map((o) => o.id)
    const base = await consultarUm<{ n: number }>(
      tx,
      sql`select count(*)::int as n from public.grupos_opcoes
          where loja_id = ${lojaId} and id <> ${id} and arquivado_em is null
            and aplica_a_opcao_id = any(${ids}::uuid[])`,
    )
    if ((base?.n ?? 0) > 0) {
      throw regraNegocio(
        'grupo_tamanho_referenciado',
        'Há grupos de adicional que dependem das opções deste grupo. Apague ou ajuste esses grupos primeiro.',
      )
    }
    await consultar(
      tx,
      sql`update public.grupos_opcoes set ativo = false, arquivado_em = coalesce(arquivado_em, now())
          where loja_id = ${lojaId} and id = ${id}`,
    )
    await auditar(tx, lojaId, 'cardapio.grupo_alterado', 'grupo', id, { acao: 'arquivado' })
  })
}

export async function criarOpcao(
  pool: Pool,
  lojaId: string,
  grupoId: string,
  e: OpcaoCriar,
): Promise<OpcaoMutacao> {
  return comTransacao(pool, async (tx) => {
    const g = await obterGrupo(tx, lojaId, grupoId)
    if (!g) throw naoEncontrado()
    const existentes = await opcoesDoGrupo(tx, lojaId, grupoId)
    validarGrupo(g, [...existentes, { padrao: e.padrao, ativo: true } as OpcaoRow])
    const id = await inserirOpcao(tx, lojaId, grupoId, e)
    await auditar(tx, lojaId, 'cardapio.grupo_alterado', 'opcao', id, { acao: 'criada', grupo_id: grupoId })
    const o = await obterOpcao(tx, lojaId, id)
    return { ...opcaoSaida(o!, agora()), impactos: [] }
  })
}

export async function atualizarOpcao(
  pool: Pool,
  lojaId: string,
  id: string,
  p: OpcaoAtualizar,
): Promise<OpcaoMutacao> {
  return comTransacao(pool, async (tx) => {
    const atual = await obterOpcao(tx, lojaId, id)
    if (!atual) throw naoEncontrado()
    const g = await obterGrupo(tx, lojaId, atual.grupo_id)
    if (!g) throw naoEncontrado()
    const novo: OpcaoRow = {
      ...atual,
      nome: p.nome ?? atual.nome,
      preco_centavos: p.preco_centavos ?? atual.preco_centavos,
      padrao: p.padrao ?? atual.padrao,
      ativo: p.ativo ?? atual.ativo,
      ordem: p.ordem ?? atual.ordem,
    }
    const irmas = (await opcoesDoGrupo(tx, lojaId, g.id)).map((o) => (o.id === id ? novo : o))
    validarGrupo(g, irmas)
    await gravarOpcao(tx, lojaId, novo)
    await auditar(tx, lojaId, 'cardapio.grupo_alterado', 'opcao', id, { acao: 'atualizada', campos: Object.keys(p) })
    const impactos = atual.ativo && !novo.ativo ? await dependentes(tx, lojaId, [id]) : []
    return { ...opcaoSaida(novo, agora()), impactos }
  })
}

/**
 * Muda a opção de grupo (desfaz o toque no "Adicionar opção" errado). Não há DELETE: a opção
 * continua na loja, só passa a valer no grupo de destino, no fim da lista e sem "padrão".
 * Recusa grupo de tamanho (origem ou destino) e grupo de destino arquivado.
 */
export async function moverOpcao(pool: Pool, lojaId: string, id: string, grupoDestinoId: string): Promise<OpcaoMutacao> {
  return comTransacao(pool, async (tx) => {
    const atual = await obterOpcao(tx, lojaId, id)
    if (!atual) throw naoEncontrado()
    const origem = await obterGrupo(tx, lojaId, atual.grupo_id)
    const destino = await obterGrupo(tx, lojaId, grupoDestinoId)
    if (!origem || !destino) throw naoEncontrado()
    const arquivado = await consultarUm<{ a: boolean }>(
      tx,
      sql`select arquivado_em is not null as a from public.grupos_opcoes where loja_id = ${lojaId} and id = ${destino.id}`,
    )
    if (arquivado?.a) throw naoEncontrado()
    if (destino.id === origem.id) throw regraNegocio('mesmo_grupo', 'A opção já está neste grupo.')
    if (origem.tipo === 'tamanho' || destino.tipo === 'tamanho') {
      throw regraNegocio('mover_opcao_tamanho', 'Opção de grupo de tamanho não muda de grupo.')
    }
    const irmasOrigem = (await opcoesDoGrupo(tx, lojaId, origem.id)).filter((o) => o.id !== id)
    const doDestino = await opcoesDoGrupo(tx, lojaId, destino.id)
    const movida: OpcaoRow = {
      ...atual,
      grupo_id: destino.id,
      padrao: false,
      ordem: doDestino.reduce((m, o) => Math.max(m, o.ordem), -1) + 1,
    }
    validarGrupo(origem, irmasOrigem)
    validarGrupo(destino, [...doDestino, movida])
    await consultar(
      tx,
      sql`update public.opcoes set grupo_id = ${destino.id}, padrao = false, ordem = ${movida.ordem}
          where loja_id = ${lojaId} and id = ${id}`,
    )
    await auditar(tx, lojaId, 'cardapio.grupo_alterado', 'opcao', id, { acao: 'movida', de: origem.id, para: destino.id })
    return { ...opcaoSaida(movida, agora()), impactos: [] }
  })
}

export async function reordenarGrupos(pool: Pool, lojaId: string, ids: readonly string[]): Promise<void> {
  await comTransacao(pool, async (tx) => {
    if (new Set(ids).size !== ids.length) throw regraNegocio('ids_duplicados', 'Ids repetidos na ordem')
    const n = await reordenar(tx, lojaId, 'grupos_opcoes', ids)
    if (n !== ids.length) throw regraNegocio('referencia_invalida', 'Algum grupo não pertence a loja')
  })
}

export async function reordenarOpcoesDoGrupo(
  pool: Pool,
  lojaId: string,
  grupoId: string,
  ids: readonly string[],
): Promise<void> {
  await comTransacao(pool, async (tx) => {
    if (!(await obterGrupo(tx, lojaId, grupoId))) throw naoEncontrado()
    if (new Set(ids).size !== ids.length) throw regraNegocio('ids_duplicados', 'Ids repetidos na ordem')
    const n = await reordenarOpcoes(tx, lojaId, grupoId, ids)
    if (n !== ids.length) throw regraNegocio('referencia_invalida', 'Alguma opção não pertence ao grupo')
  })
}
