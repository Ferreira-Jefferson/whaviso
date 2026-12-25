// Regra do motoboy da conta. Sem Fastify aqui: recebe o escopo ja resolvido pelo kernel de tenant.
// O que o usuario ve e muda e sempre limitado as lojas do escopo; gerir exige `pessoas:gerir` na loja
// afetada. A identidade nunca cruza contas (a conta vem do escopo e o banco barra por trigger).
import type { EscopoLoja, TrazerDeLojaSaida } from '@whaviso/shared/contracts'
import { comTransacao, type Executor, type Pool } from '@whaviso/shared/db'
import { conflito, naoEncontrado, proibido, regraNegocio } from '../../shared/http_errors'
import { nomeComparavel, permite, prepararTrazerDeLoja } from '../../shared/tenant'
import * as repo from './repo'
import type { MotoboyContaListaDto } from './schemas'

export interface Ator {
  userId: string
  contaId: string
  lojaAtiva: string
  lojaIds: string[]
  papelPorLoja: Record<string, string>
}

export const atorDoEscopo = (e: EscopoLoja & { loja_ativa: string }): Ator => ({
  userId: e.user_id,
  contaId: e.conta_id,
  lojaAtiva: e.loja_ativa,
  lojaIds: e.loja_ids,
  papelPorLoja: e.papel_por_loja,
})

const podeGerir = (a: Ator, lojaId: string): boolean => {
  const papel = a.papelPorLoja[lojaId]
  return !!papel && permite('loja', papel, 'pessoas:gerir')
}

/** Cria na loja de destino o cadastro (pessoa e linha de entrega) da mesma identidade. */
async function criarNaLoja(
  tx: Executor,
  origem: { motoboy_id: string; pessoa_id: string | null },
  grupo: { id: string; nome: string },
  destino: string,
): Promise<void> {
  const cargo = await repo.cargoMotoboyId(tx)
  if (!cargo) throw regraNegocio('cargo_motoboy_ausente', 'Cargo motoboy não encontrado')
  const pessoa = await repo.copiarPessoa(tx, origem.pessoa_id, grupo.nome, destino, cargo.id)
  await repo.copiarMotoboy(tx, origem.motoboy_id, destino, pessoa!.id, grupo.id)
}

export function criarServicoMotoboysConta(pool: Pool) {
  return {
    async listar(a: Ator): Promise<MotoboyContaListaDto> {
      const [linhas, lojas] = await Promise.all([repo.listarLinhas(pool, a.lojaIds), repo.lojasDoEscopo(pool, a.lojaIds)])
      const grupos = new Map<string, MotoboyContaListaDto['itens'][number]>()
      for (const l of linhas) {
        const g = grupos.get(l.grupo_id) ?? { id: l.grupo_id, nome: l.nome, veiculo: l.veiculo, lojas: [] }
        g.lojas.push({
          loja_id: l.loja_id, loja_nome: l.loja_nome, motoboy_id: l.motoboy_id, pessoa_id: l.pessoa_id,
          ativo: l.ativo, pode_gerir: podeGerir(a, l.loja_id),
        })
        grupos.set(l.grupo_id, g)
      }
      return {
        itens: [...grupos.values()],
        lojas: lojas.map((l) => ({ id: l.id, nome: l.nome, pode_gerir: podeGerir(a, l.id) })),
      }
    },

    /** Marca mais uma loja em que o motoboy atende (cria o cadastro la, copiando os dados). */
    async atenderEm(a: Ator, grupoId: string, lojaId: string): Promise<MotoboyContaListaDto> {
      if (!a.lojaIds.includes(lojaId)) throw naoEncontrado('Loja não encontrada')
      if (!podeGerir(a, lojaId)) throw proibido('Sem permissão para gerir a equipe desta loja')
      await comTransacao(pool, async (tx) => {
        const g = await repo.travarGrupo(tx, grupoId, a.contaId)
        if (!g) throw naoEncontrado('Motoboy não encontrado')
        const linhas = await repo.linhasDoGrupo(tx, grupoId, a.contaId)
        const jaNaLoja = linhas.find((l) => l.loja_id === lojaId)
        if (jaNaLoja?.ativo) throw conflito('motoboy_ja_na_loja', 'Este motoboy já atende nesta loja')
        if (jaNaLoja) {
          await repo.reativar(tx, jaNaLoja.motoboy_id)
        } else {
          // Origem dos dados: uma loja do grupo que o usuario enxerga (prefere a loja ativa).
          const origem = linhas.find((l) => l.loja_id === a.lojaAtiva) ?? linhas.find((l) => a.lojaIds.includes(l.loja_id))
          if (!origem) throw naoEncontrado('Motoboy não encontrado')
          await criarNaLoja(tx, origem, g, lojaId)
        }
        await repo.registrarEvento(tx, {
          lojaId, tipo: 'motoboy_conta.loja_vinculada', entidadeId: grupoId, detalhes: { user_id: a.userId },
        })
      })
      return this.listar(a)
    },

    /**
     * Traz para a loja ativa todos os motoboys ativos de outra loja, na MESMA identidade (um cadastro só).
     * Quem já tem cadastro aqui fica como está, até o desativado: alguém o desligou desta loja de propósito.
     * Homônimo de outro grupo também não entra: seria a mesma pessoa duas vezes (o dono une na tela).
     */
    async trazerDeLoja(escopo: EscopoLoja, a: Ator, origem: string): Promise<TrazerDeLojaSaida> {
      return comTransacao(pool, async (tx) => {
        await prepararTrazerDeLoja(tx, escopo, origem, a.lojaAtiva, 'pessoas:ver')
        const daOrigem = await repo.ativosDaLoja(tx, origem)
        const daqui = await repo.cadastradosNaLoja(tx, a.lojaAtiva)
        const grupos = new Set(daqui.map((m) => m.grupo_id))
        const nomes = new Set(daqui.map((m) => nomeComparavel(m.nome)))
        let copiados = 0
        for (const m of daOrigem) {
          if (grupos.has(m.grupo_id) || nomes.has(nomeComparavel(m.nome))) continue
          const g = await repo.travarGrupo(tx, m.grupo_id, a.contaId)
          if (!g) continue
          await criarNaLoja(tx, m, g, a.lojaAtiva)
          await repo.registrarEvento(tx, {
            lojaId: a.lojaAtiva, tipo: 'motoboy_conta.loja_vinculada', entidadeId: g.id,
            detalhes: { user_id: a.userId, origem_loja_id: origem },
          })
          copiados++
        }
        return { copiados, ignorados: daOrigem.length - copiados }
      })
    },

    /**
     * Une dois cadastros que sao a mesma pessoa: o grupo `outroId` passa a fazer parte de `grupoId`.
     * Exige gerir TODAS as lojas dos dois (nao mexe em loja que o usuario nao administra) e que as
     * duas pontas nao tenham cadastro na mesma loja (a loja ja tem os dois como pessoas distintas).
     */
    async unir(a: Ator, grupoId: string, outroId: string): Promise<MotoboyContaListaDto> {
      if (grupoId === outroId) throw regraNegocio('mesmo_motoboy', 'Escolha dois cadastros diferentes')
      await comTransacao(pool, async (tx) => {
        // Ordem fixa evita deadlock entre duas unioes cruzadas.
        const [primeiro, segundo] = [grupoId, outroId].sort()
        const g1 = await repo.travarGrupo(tx, primeiro!, a.contaId)
        const g2 = await repo.travarGrupo(tx, segundo!, a.contaId)
        if (!g1 || !g2) throw naoEncontrado('Motoboy não encontrado')
        const [l1, l2] = await Promise.all([
          repo.linhasDoGrupo(tx, grupoId, a.contaId), repo.linhasDoGrupo(tx, outroId, a.contaId),
        ])
        for (const l of [...l1, ...l2]) {
          if (!a.lojaIds.includes(l.loja_id)) throw naoEncontrado('Motoboy não encontrado')
          if (!podeGerir(a, l.loja_id)) throw proibido('Sem permissão para gerir a equipe de uma das lojas')
        }
        const lojasUm = new Set(l1.map((l) => l.loja_id))
        if (l2.some((l) => lojasUm.has(l.loja_id))) {
          throw conflito(
            'lojas_em_comum',
            'Os dois cadastros já existem na mesma loja. Desative um deles na equipe da loja antes de unir.',
          )
        }
        await repo.moverLinhas(tx, outroId, grupoId)
        await repo.registrarEvento(tx, {
          lojaId: a.lojaAtiva, tipo: 'motoboy_conta.unido', entidadeId: grupoId,
          detalhes: { user_id: a.userId, outro_id: outroId },
        })
      })
      return this.listar(a)
    },

    /**
     * Desativa (ativo=false) ou reativa (ativo=true) o motoboy numa loja. Não apaga: o inativo some
     * das escolhas de despacho e continua no histórico e no acerto.
     */
    async mudarAtivo(a: Ator, grupoId: string, lojaId: string, ativo: boolean): Promise<MotoboyContaListaDto> {
      if (!a.lojaIds.includes(lojaId)) throw naoEncontrado('Loja não encontrada')
      if (!podeGerir(a, lojaId)) throw proibido('Sem permissão para gerir a equipe desta loja')
      await comTransacao(pool, async (tx) => {
        const g = await repo.travarGrupo(tx, grupoId, a.contaId)
        if (!g) throw naoEncontrado('Motoboy não encontrado')
        const linhas = await repo.linhasDoGrupo(tx, grupoId, a.contaId)
        const linha = linhas.find((l) => l.loja_id === lojaId)
        if (!linha) throw naoEncontrado('Este motoboy não tem cadastro nesta loja')
        if (ativo) await repo.reativar(tx, linha.motoboy_id)
        else await repo.desativar(tx, linha.motoboy_id)
        await repo.registrarEvento(tx, {
          lojaId, tipo: ativo ? 'motoboy_conta.reativado' : 'motoboy_conta.desativado', entidadeId: grupoId,
          detalhes: { user_id: a.userId },
        })
      })
      return this.listar(a)
    },

    /** Desfaz o vinculo de UMA loja: a linha dela vira um motoboy proprio de novo (historico fica). */
    async separar(a: Ator, grupoId: string, lojaId: string): Promise<MotoboyContaListaDto> {
      if (!a.lojaIds.includes(lojaId)) throw naoEncontrado('Loja não encontrada')
      if (!podeGerir(a, lojaId)) throw proibido('Sem permissão para gerir a equipe desta loja')
      await comTransacao(pool, async (tx) => {
        const g = await repo.travarGrupo(tx, grupoId, a.contaId)
        if (!g) throw naoEncontrado('Motoboy não encontrado')
        const linhas = await repo.linhasDoGrupo(tx, grupoId, a.contaId)
        const linha = linhas.find((l) => l.loja_id === lojaId)
        if (!linha) throw naoEncontrado('Este motoboy não tem cadastro nesta loja')
        if (linhas.length < 2) throw conflito('motoboy_so_numa_loja', 'Este motoboy atende só nesta loja')
        await repo.separarLinha(tx, linha.motoboy_id, a.contaId, g.nome)
        await repo.registrarEvento(tx, {
          lojaId, tipo: 'motoboy_conta.separado', entidadeId: grupoId, detalhes: { user_id: a.userId },
        })
      })
      return this.listar(a)
    },
  }
}
