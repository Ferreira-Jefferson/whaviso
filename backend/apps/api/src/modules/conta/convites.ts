// Regra de convites: criar (token so em hash), listar pendentes, revogar e aceitar (uso unico).
import { comTransacao, type Executor, type Pool } from '@whaviso/shared/db'
import type { PapelMembro } from '@whaviso/shared/contracts'
import { Conflito, HttpError, NaoEncontrado, Proibido, regraNegocio } from '../../shared/http_errors'
import { gerarToken, sha256Hex } from '../../shared/tokens'
import { alcanca, exigirGestor, resolverAtor } from './contexto'
import {
  auditar,
  buscarConvite,
  buscarConvitePorHash,
  consumirConvite,
  contarPendentesDoEmail,
  convitesIrmaos,
  emailDoUsuario,
  emailPertenceAOutraConta,
  liberarEmailConvidado,
  retirarLiberacaoDeConvite,
  revogarPendentesDoAlvo,
  inserirConvite,
  inserirMembro,
  nomeDoUsuario,
  listarConvitesPendentes,
  lojaDaConta,
  membroExato,
  atualizarMembro,
  revogarConvite,
  vinculosAtivos,
  type ConviteLinha,
} from './repo'
import type { ConviteCriarEntradaT } from './schemas'

const VALIDADE_DIAS = 7

export type ConviteSaida = Omit<ConviteLinha, 'conta_id' | 'aceito_em' | 'revogado_em'> & {
  link?: string
}

const paraSaida = (c: ConviteLinha, link?: string): ConviteSaida => ({
  id: c.id,
  loja_id: c.loja_id,
  email: c.email,
  papel: c.papel,
  expira_em: c.expira_em,
  criado_em: c.criado_em,
  ...(link ? { link } : {}),
})

/** Cria o convite. O token claro so existe na resposta desta chamada (nada no banco, nada em log). */
export async function criarConvite(
  pool: Pool,
  userId: string,
  entrada: ConviteCriarEntradaT,
  appUrl: string,
): Promise<ConviteSaida> {
  const lojaId = entrada.loja_destino_id ?? null
  const email = entrada.email ?? null
  const papel = entrada.papel
  const token = gerarToken()

  const convite = await comTransacao(pool, async (tx) => {
    const ator = await resolverAtor(tx, userId)
    exigirGestor(ator)
    if (!ator.ehDono) {
      if (papel === 'dono') throw new Proibido('Apenas dono convida dono', 'apenas_dono')
      // O gerente convida só cargos abaixo dele: gerente novo só o dono cria.
      if (papel === 'gerente') throw new Proibido('Apenas o dono convida gerente', 'apenas_dono')
      if (!alcanca(ator, lojaId)) throw new Proibido('Loja fora do seu alcance', 'loja_fora_do_alcance')
    }
    if (papel === 'dono' && lojaId !== null) {
      throw regraNegocio('dono_todas_lojas', 'Dono vale para todas as lojas da conta')
    }
    // SEC-002: a unica coisa vinda do corpo e a loja_id, validada contra a conta do ator.
    if (lojaId !== null && !(await lojaDaConta(tx, lojaId, ator.contaId))) {
      throw new NaoEncontrado('Loja não encontrada', 'loja_nao_encontrada')
    }
    if (email) {
      // O usuário já está em outra conta: o aceite falharia, então recusa já na criação (mesma mensagem da tela).
      if (await emailPertenceAOutraConta(tx, email, ator.contaId)) {
        throw new Conflito('Este e-mail já faz parte de outra conta', 'membro_de_outra_conta')
      }
      // O convite libera o login do e-mail (allowlist). Acesso revogado pelo operador nao reabre.
      if (!(await liberarEmailConvidado(tx, email, ator.contaId))) {
        throw regraNegocio('acesso_revogado', 'O acesso deste e-mail foi revogado pela Whaviso')
      }
      await revogarPendentesDoAlvo(tx, ator.contaId, email, lojaId)
    }
    const criado = await inserirConvite(tx, {
      contaId: ator.contaId,
      lojaId,
      email,
      papel,
      tokenHash: sha256Hex(token),
      criadoPor: (ator.vinculos.find((v) => v.papel !== 'atendente') ?? ator.vinculos[0]!).id,
      dias: VALIDADE_DIAS,
    })
    await auditar(tx, {
      tipo: 'membro.convidado',
      entidade: 'convite',
      entidadeId: criado.id,
      lojaId,
      detalhes: { papel },
    })
    return criado
  })
  return paraSaida(convite, `${appUrl.replace(/\/+$/, '')}/convite/${token}`)
}

export async function listarConvites(pool: Pool, userId: string): Promise<ConviteSaida[]> {
  const ator = await resolverAtor(pool, userId)
  exigirGestor(ator)
  const todos = await listarConvitesPendentes(pool, ator.contaId)
  return todos.filter((c) => alcanca(ator, c.loja_id)).map((c) => paraSaida(c))
}

export async function revogar(pool: Pool, userId: string, conviteId: string): Promise<void> {
  await comTransacao(pool, async (tx) => {
    const ator = await resolverAtor(tx, userId)
    exigirGestor(ator)
    const convite = await buscarConvite(tx, conviteId, ator.contaId)
    if (!convite || !alcanca(ator, convite.loja_id)) throw new NaoEncontrado()
    if (!(await revogarConvite(tx, convite.id))) {
      throw new Conflito('Convite já aceito ou revogado', 'convite_encerrado')
    }
    // Sem outro convite pendente, o e-mail volta a nao ter acesso (so se foi o convite que liberou).
    if (convite.email && (await contarPendentesDoEmail(tx, ator.contaId, convite.email)) === 0) {
      await retirarLiberacaoDeConvite(tx, convite.email, ator.contaId)
    }
    await auditar(tx, {
      tipo: 'membro.convidado',
      entidade: 'convite',
      entidadeId: convite.id,
      lojaId: convite.loja_id,
      detalhes: { revogado: true },
    })
  })
}

export interface AceiteSaida {
  membro_id: string
  conta_id: string
  loja_id: string | null
  papel: PapelMembro
}

/** Aceite atomico: qualquer usuario autenticado, mesmo sem membership. */
export async function aceitar(pool: Pool, userId: string, token: string): Promise<AceiteSaida> {
  return comTransacao(pool, async (tx) => {
    const convite = await buscarConvitePorHash(tx, sha256Hex(token))
    if (!convite) throw new NaoEncontrado('Convite inválido', 'convite_invalido')
    if (convite.revogado_em) throw new HttpError(410, 'convite_revogado', 'Convite revogado')
    if (convite.aceito_em) {
      // Mesma pessoa abrindo o link de novo (recarregou a tela, clicou duas vezes): idempotente.
      if (convite.aceito_por_user_id === userId) {
        const ja = await membroExato(tx, userId, convite.conta_id, convite.loja_id)
        if (ja && ja.ativo) {
          return { membro_id: ja.id, conta_id: ja.conta_id, loja_id: ja.loja_id, papel: ja.papel }
        }
      }
      throw new Conflito('Convite já utilizado', 'convite_ja_aceito')
    }
    if (convite.expirado) throw new HttpError(410, 'convite_expirado', 'Convite expirado')

    // Convite por e-mail: so a pessoa convidada aceita (o link vazado nao serve a outra conta).
    if (convite.email) {
      const meuEmail = await emailDoUsuario(tx, userId)
      if (!meuEmail || meuEmail.toLowerCase() !== convite.email.toLowerCase()) {
        throw new Proibido('Este convite e para outro e-mail', 'convite_de_outro_email')
      }
    }

    // Conta unica por usuario (o kernel de escopo nega conta ambigua).
    const outros = await vinculosAtivos(tx, userId)
    if (outros.some((v) => v.conta_id !== convite.conta_id)) {
      throw new Conflito('Usuário já pertence a outra conta', 'membro_de_outra_conta')
    }

    const principal = await aplicarConvite(tx, userId, convite, outros)
    // Convite de varias lojas = um convite por loja com o mesmo e-mail: o aceite leva todos.
    if (convite.email) {
      for (const irmao of await convitesIrmaos(tx, convite.conta_id, convite.email, convite.id)) {
        const atuais = await vinculosAtivos(tx, userId)
        const jaTem = atuais.some((v) => v.loja_id === null || v.loja_id === irmao.loja_id)
        if (!jaTem) await aplicarConvite(tx, userId, irmao, atuais)
      }
    }
    return principal
  })
}

type Alvo = Pick<ConviteLinha, 'id' | 'conta_id' | 'loja_id' | 'papel'>

/** Consome o convite e cria (ou reativa) o vinculo. 409 sem consumir se ja e membro do alcance. */
async function aplicarConvite(
  tx: Executor,
  userId: string,
  convite: Alvo,
  vinculos: { conta_id: string; loja_id: string | null }[],
): Promise<AceiteSaida> {
  // Ja e membro ativo daquele alcance? 409 sem consumir o token.
  const exato = await membroExato(tx, userId, convite.conta_id, convite.loja_id)
  const jaTodas = vinculos.some((v) => v.loja_id === null)
  if ((exato && exato.ativo) || (convite.loja_id !== null && jaTodas)) {
    throw new Conflito('Usuário já é membro', 'ja_membro')
  }

  if (!(await consumirConvite(tx, convite.id, userId))) {
    throw new Conflito('Convite já utilizado', 'convite_ja_aceito')
  }
  // O nome vem do perfil do login (Google ou metadados do Auth); sem nome, a lista usa o e-mail.
  const nome = await nomeDoUsuario(tx, userId)
  const membro = exato
    ? await atualizarMembro(tx, exato.id, convite.conta_id, convite.papel, true, nome)
    : await inserirMembro(tx, {
        contaId: convite.conta_id,
        lojaId: convite.loja_id,
        userId,
        papel: convite.papel,
        nome,
      })
  await auditar(tx, {
    tipo: 'membro.aceito',
    entidade: 'membro',
    entidadeId: membro.id,
    lojaId: membro.loja_id,
    detalhes: { papel: membro.papel, origem: 'convite' },
  })
  return {
    membro_id: membro.id,
    conta_id: membro.conta_id,
    loja_id: membro.loja_id,
    papel: membro.papel,
  }
}
