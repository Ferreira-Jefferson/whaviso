// Regra do cadastro de template de campanha no console. Sem HTTP aqui; erros via shared/http_errors.
import { comTransacao, type Pool } from '@whaviso/shared/db'
import { conflito, naoEncontrado, regraNegocio } from '../../shared/http_errors'
import * as repo from './repo'
import type { PlataformaTemplateDTO, PlataformaTemplateNovo } from './schemas'

/** Violacao de indice unico (23505): chave ativa repetida ou nome_meta com a mesma versao. */
function traduzir(e: unknown): unknown {
  if ((e as { code?: string } | null)?.code === '23505') {
    return conflito('template_duplicado', 'Já existe um template com esse nome da Meta neste escopo')
  }
  // templates_linguagem_limpa: texto com vocabulario vetado (23514).
  if ((e as { code?: string } | null)?.code === '23514') {
    return regraNegocio('texto_vetado', 'O texto usa uma palavra que a política de linguagem não permite')
  }
  return e
}

export function criarServicoTemplates(pool: Pool) {
  return {
    async listar() {
      return { itens: await repo.listar(pool) }
    },

    /**
     * Cadastra o template que a Meta ja aprovou. Aprovado nasce ativo e passa a aparecer para a loja
     * (ou para todas, sem loja); o ativo anterior da mesma chave e escopo sai de cena.
     */
    async criar(d: PlataformaTemplateNovo): Promise<PlataformaTemplateDTO> {
      if (d.loja_id && !(await repo.lojaExiste(pool, d.loja_id))) throw naoEncontrado('Loja não encontrada')
      // Cada {{n}} do texto precisa ter o nome da variavel correspondente.
      const marcadores = new Set([...d.texto.matchAll(/\{\{(\d+)\}\}/g)].map((m) => Number(m[1])))
      const max = marcadores.size ? Math.max(...marcadores) : 0
      if (max !== d.variaveis.length) {
        throw regraNegocio(
          'variaveis_inconsistentes',
          'A lista de variáveis precisa ter um nome para cada {{n}} do texto',
        )
      }
      const ativo = d.status_meta === 'aprovado'
      try {
        const id = await comTransacao(pool, async (tx) => {
          if (ativo) await repo.desativarAtivoDaChave(tx, d.loja_id, d.chave, null)
          return repo.criar(tx, d, ativo)
        })
        return (await repo.buscar(pool, id))!
      } catch (e) {
        throw traduzir(e)
      }
    },

    async mudar(id: string, d: { status_meta?: string; ativo?: boolean }): Promise<PlataformaTemplateDTO> {
      const atual = await repo.buscar(pool, id)
      if (!atual) throw naoEncontrado('Template não encontrado')
      const status = d.status_meta ?? atual.status_meta
      if (d.ativo === true && status !== 'aprovado') {
        throw regraNegocio('template_nao_aprovado', 'Só um template aprovado pela Meta pode ficar ativo')
      }
      try {
        await comTransacao(pool, async (tx) => {
          if (d.ativo === true) await repo.desativarAtivoDaChave(tx, atual.loja_id, atual.chave, id)
          // Rejeitar ou voltar a pendente tira o template de uso.
          const ativo = status !== 'aprovado' ? false : d.ativo
          await repo.mudar(tx, id, { status_meta: d.status_meta, ativo })
        })
      } catch (e) {
        throw traduzir(e)
      }
      return (await repo.buscar(pool, id))!
    },
  }
}
