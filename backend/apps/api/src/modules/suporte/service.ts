// Regra do modulo `suporte`. Sem acesso HTTP aqui; erros de dominio via shared/http_errors.
// Dono das tabelas `chamados_suporte`/`chamados_suporte_mensagens` (via repo). A parte de acesso
// assistido (grants) e DELEGADA ao kernel shared/acesso_suporte: este modulo nao toca as tabelas
// de acesso direto (fronteira feature-first). Nenhum dado sensivel/PII vai para log.
//
// Transicoes de status do chamado:
//   abrir                -> 'aberto'
//   loja manda mensagem  -> 'aberto'     (volta para a fila, aguardando a equipe)
//   operador responde    -> 'respondido'
//   loja encerra (PATCH) -> 'resolvido'
import { comTransacao, type Pool } from '@whaviso/shared/db'
import type {
  AcessoSuporte, ChamadoFicha, ChamadoMensagem, ChamadoResumo, ListaAcessos, ListaChamados, ListaLeituras,
  NovoAcesso, NovoChamado, PedidoAcessoSaida, SuporteChamadosQuery,
} from '@whaviso/shared/contracts'
import { rotuloConta, rotuloLoja } from '@whaviso/shared/contracts'
import { servicoAcessoSuporte } from '../../shared/acesso_suporte'
import { naoEncontrado } from '../../shared/http_errors'
import { codificarCursor, decodificarCursor } from './cursor'
import * as repo from './repo'

/** Mensagem fixa no fio quando a equipe pede acesso (o dono ve o botao de permitir no chamado). */
export const TEXTO_PEDIDO_ACESSO =
  'Pedimos acesso ao conteúdo da loja para atender este chamado. Você decide: permita por 1 dia ou ignore o pedido.'

export function criarServicoSuporte(pool: Pool) {
  return {
    // ========================================================================= LOJA (chamados)
    async listarChamadosLoja(lojaId: string): Promise<ListaChamados> {
      return { itens: await repo.listarPorLoja(pool, lojaId) }
    },

    async abrirChamado(lojaId: string, userId: string, d: NovoChamado): Promise<ChamadoResumo> {
      return comTransacao(pool, async (tx) => {
        const chamado = await repo.inserirChamado(tx, {
          lojaId, assunto: d.assunto, criadoPor: userId,
        })
        await repo.inserirMensagem(tx, {
          chamadoId: chamado.id, autorTipo: 'loja', autorUserId: userId, texto: d.mensagem,
        })
        return chamado
      })
    },

    async fichaLoja(lojaId: string, chamadoId: string): Promise<ChamadoFicha> {
      const chamado = await repo.buscarPorIdNaLoja(pool, chamadoId, lojaId)
      if (!chamado) throw naoEncontrado('Chamado não encontrado')
      return {
        chamado,
        mensagens: await repo.mensagensDoChamado(pool, chamadoId),
        acesso_pedido_em: await servicoAcessoSuporte.pedidoPendente(pool, lojaId, chamadoId),
      }
    },

    async mensagemLoja(
      lojaId: string, chamadoId: string, userId: string, texto: string,
    ): Promise<ChamadoMensagem> {
      return comTransacao(pool, async (tx) => {
        const chamado = await repo.buscarPorIdNaLoja(tx, chamadoId, lojaId)
        if (!chamado) throw naoEncontrado('Chamado não encontrado')
        const msg = await repo.inserirMensagem(tx, {
          chamadoId, autorTipo: 'loja', autorUserId: userId, texto,
        })
        // Loja respondeu: volta para a fila da equipe.
        await repo.atualizarStatus(tx, chamadoId, 'aberto', lojaId)
        return msg
      })
    },

    async resolverLoja(lojaId: string, chamadoId: string): Promise<ChamadoResumo> {
      const atualizado = await repo.atualizarStatus(pool, chamadoId, 'resolvido', lojaId)
      if (!atualizado) throw naoEncontrado('Chamado não encontrado')
      return atualizado
    },

    // ========================================================================= LOJA (acessos)
    async listarAcessosLoja(lojaId: string): Promise<ListaAcessos> {
      return { itens: await servicoAcessoSuporte.listarPorLoja(pool, lojaId) }
    },

    async listarLeituras(lojaId: string): Promise<ListaLeituras> {
      return { itens: await servicoAcessoSuporte.listarLeiturasPorLoja(pool, lojaId) }
    },

    async concederAcesso(lojaId: string, userId: string, d: NovoAcesso): Promise<AcessoSuporte> {
      // chamado_id, se informado, tem que ser um chamado DESTA loja (consentimento ancorado nela).
      if (d.chamado_id) {
        const chamado = await repo.buscarPorIdNaLoja(pool, d.chamado_id, lojaId)
        if (!chamado) throw naoEncontrado('Chamado não encontrado')
      }
      const expiraEm =
        d.duracao_horas !== undefined
          ? new Date(Date.now() + d.duracao_horas * 60 * 60 * 1000).toISOString()
          : d.expira_em!
      return comTransacao(pool, (tx) =>
        servicoAcessoSuporte.conceder(tx, {
          lojaId, concedidoPor: userId, motivo: d.motivo ?? null, expiraEm, chamadoId: d.chamado_id ?? null,
        }),
      )
    },

    async revogarAcesso(lojaId: string, acessoId: string, userId: string): Promise<AcessoSuporte> {
      return comTransacao(pool, (tx) =>
        servicoAcessoSuporte.revogar(tx, { id: acessoId, lojaId, revogadoPor: userId }),
      )
    },

    // ======================================================================= CONSOLE (operador)
    async filaChamados(q: SuporteChamadosQuery) {
      const apos = q.cursor ? decodificarCursor(q.cursor) : null
      const linhas = await repo.listarFila(pool, {
        status: q.status ?? null, apos, limite: q.limite,
      })
      const pagina = linhas.slice(0, q.limite)
      const ultima = pagina[pagina.length - 1]
      const proximoCursor =
        linhas.length > q.limite && ultima
          ? codificarCursor({ instante: ultima.atualizado_em, id: ultima.id })
          : null
      const itens = pagina.map(({ loja_codigo, conta_id, ...item }) => ({
        ...item,
        loja_rotulo: rotuloLoja({ nome: item.loja_nome, codigo_publico: loja_codigo }),
        conta_rotulo: rotuloConta({ nome: item.conta_nome, id: conta_id }),
      }))
      return { itens, proximoCursor }
    },

    async fichaConsole(chamadoId: string): Promise<ChamadoFicha> {
      const chamado = await repo.buscarPorId(pool, chamadoId)
      if (!chamado) throw naoEncontrado('Chamado não encontrado')
      return {
        chamado,
        mensagens: await repo.mensagensDoChamado(pool, chamadoId),
        acesso_pedido_em: await servicoAcessoSuporte.pedidoPendente(pool, chamado.loja_id, chamadoId),
      }
    },

    async mensagemConsole(
      chamadoId: string, userId: string, texto: string,
    ): Promise<ChamadoMensagem> {
      return comTransacao(pool, async (tx) => {
        const chamado = await repo.buscarPorId(tx, chamadoId)
        if (!chamado) throw naoEncontrado('Chamado não encontrado')
        const msg = await repo.inserirMensagem(tx, {
          chamadoId, autorTipo: 'operador', autorUserId: userId, texto,
        })
        // Operador respondeu: chamado passa a 'respondido'.
        await repo.atualizarStatus(tx, chamadoId, 'respondido', null)
        return msg
      })
    },

    /**
     * A equipe pede o acesso no chamado: grava o pedido na auditoria e avisa o dono no fio do
     * chamado. Repetir com pedido pendente nao duplica. Quem concede continua sendo a loja.
     */
    async pedirAcesso(chamadoId: string, operadorUserId: string): Promise<PedidoAcessoSaida> {
      return comTransacao(pool, async (tx) => {
        const chamado = await repo.buscarPorId(tx, chamadoId)
        if (!chamado) throw naoEncontrado('Chamado não encontrado')
        const r = await servicoAcessoSuporte.pedirAcesso(tx, {
          lojaId: chamado.loja_id, chamadoId, operadorUserId,
        })
        if (r.novo) {
          await repo.inserirMensagem(tx, {
            chamadoId, autorTipo: 'operador', autorUserId: operadorUserId, texto: TEXTO_PEDIDO_ACESSO,
          })
          await repo.atualizarStatus(tx, chamadoId, 'respondido', null)
        }
        return { acesso_pedido_em: r.pedido_em }
      })
    },

    /** Grants de uma loja, para o operador ver se ha consentimento ativo (nunca concede/revoga). */
    async acessosDaLoja(lojaId: string): Promise<ListaAcessos> {
      return { itens: await servicoAcessoSuporte.listarPorLoja(pool, lojaId) }
    },
  }
}
