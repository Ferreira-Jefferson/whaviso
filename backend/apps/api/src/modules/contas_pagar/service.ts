// Regra do modulo contas a pagar. Sem acesso HTTP aqui; erros de dominio via shared/http_errors.
// Dinheiro em centavos. O telefone do fornecedor e PII: nunca vai a log nem a evento; a saida traz
// so a mascara (ultimos 4) e o claro so em `revelarTelefone` (dono/gerente). O nome do credor vem
// por read-model (join), nunca importando os modulos fornecedor/pessoas.
import { comTransacao, type Executor, type Pool } from '@whaviso/shared/db'
import { hojeSp } from '@whaviso/shared/datas'
import { ultimos4 } from '@whaviso/shared/pix_credencial'
import { conflito, naoEncontrado, regraNegocio } from '../../shared/http_errors'
import type { Cifra } from './cripto'
import * as repo from './repo'
import * as escrita from './repo_escrita'
import { calcularAPagar, calcularAcerto, mesesDoPeriodo, situacaoPagamento } from './calculo'
import type {
  AcertoAjusteNovo, AcertoContaDto, AcertoMotoboyLinhaDto, AcertoPagoDto, AcertoPeriodoDto, ContaPagarDto,
  ContaPagarNovo, ContaPagarPatch, FornecedorDto, FornecedorNovo, FornecedorPatch, PagarAcertoNovo,
} from './schemas'

export interface Ator {
  lojaId: string
  userId: string
}

/** Teto do periodo de consulta do acerto (a leitura materializa lancamentos). */
const MAX_DIAS_ACERTO = 93

export function criarServicoContasPagar(pool: Pool, cifra: Cifra) {
  /** Ultimos 4 digitos do telefone decifrado; nunca o numero completo. */
  const mascara = (cifrado: Buffer | null): string | null => {
    if (!cifrado) return null
    try {
      return ultimos4(cifra.decifrar(cifrado).toString('utf8'))
    } catch {
      return null
    }
  }

  const fornecedorSaida = (f: repo.FornecedorLinha): FornecedorDto => ({
    id: f.id,
    nome: f.nome,
    documento: f.documento,
    telefone_ultimos4: mascara(f.telefone_cifrado),
    observacoes: f.observacoes,
    ativo: f.ativo,
    criado_em: f.criado_em,
    atualizado_em: f.atualizado_em,
  })

  const contaSaida = (c: repo.ContaPagarLinha): ContaPagarDto => ({
    id: c.id,
    credor_tipo: c.credor_tipo,
    credor_id: c.credor_id,
    credor_nome: c.credor_nome,
    descricao: c.descricao,
    valor_centavos: c.valor_centavos,
    vencimento: c.vencimento,
    competencia: c.competencia,
    status: c.status,
    vencida: c.vencida,
    pago_em: c.pago_em,
    criado_em: c.criado_em,
    repete_mensal: c.repete_mensal,
    repete: c.repete,
    proxima_vencimento: c.proxima_vencimento,
    proxima_aparece_em: c.proxima_aparece_em,
  })

  function evento(
    exec: Executor, a: Ator, tipo: string, entidade: string, entidadeId: string,
    detalhes: Record<string, unknown> = {},
  ) {
    return escrita.registrarEvento(exec, {
      lojaId: a.lojaId, tipo, entidade, entidadeId, detalhes: { user_id: a.userId, ...detalhes },
    })
  }

  /** Telefone -> cifra (E.164). null limpa; undefined mantem. Invalido vira 422. */
  function cifrarTelefone(telefone: string | null | undefined): Buffer | null | undefined {
    if (telefone === undefined) return undefined
    if (telefone === null) return null
    const e164 = cifra.normalizarTelefoneBR(telefone)
    if (!e164) throw regraNegocio('telefone_invalido', 'Telefone inválido')
    return cifra.cifrar(Buffer.from(e164, 'utf8'))
  }

  async function fornecedorExistente(a: Ator, id: string): Promise<repo.FornecedorLinha> {
    const f = await repo.obterFornecedor(pool, a.lojaId, id)
    if (!f) throw naoEncontrado('Fornecedor não encontrado')
    return f
  }

  async function contaPorId(a: Ator, id: string): Promise<ContaPagarDto> {
    const c = await repo.obterConta(pool, a.lojaId, id)
    if (!c) throw naoEncontrado('Conta não encontrada')
    return contaSaida(c)
  }

  // --- Acerto do motoboy por periodo (aplica o regime de pagamento sobre o ledger) ---

  function validarPeriodoAcerto(de: string, ate: string): void {
    if (ate < de) {
      throw regraNegocio('periodo_invalido', 'A data final não pode ser anterior à inicial')
    }
    const dias = Math.round((Date.parse(`${ate}T00:00:00Z`) - Date.parse(`${de}T00:00:00Z`)) / 86_400_000) + 1
    if (dias > MAX_DIAS_ACERTO) {
      throw regraNegocio('periodo_muito_longo', `O período máximo é de ${MAX_DIAS_ACERTO} dias`)
    }
  }

  function montarLinhaAcerto(
    g: repo.AcertoAgregadoDb, meses: number, lancs: repo.AcertoLancamentoDb[],
    cancelados: repo.AcertoCanceladoDb[] = [],
  ): AcertoMotoboyLinhaDto {
    const { fixo, total } = calcularAcerto(g, meses)
    const sit = situacaoPagamento(g)
    return {
      motoboy_id: g.motoboy_id,
      motoboy_nome: g.motoboy_nome,
      regime_pagamento: g.regime_pagamento,
      periodicidade_fixo: g.periodicidade_fixo,
      valor_fixo_centavos: g.valor_fixo_centavos,
      qtd_entregas: g.qtd_entregas,
      dias_trabalhados: g.dias_trabalhados,
      entregas_centavos: g.entregas_centavos,
      fixo_centavos: fixo,
      ajustes_centavos: g.ajustes_centavos,
      total_centavos: total,
      pago: sit.pago,
      pago_centavos: sit.pagoCentavos,
      a_pagar_centavos: sit.aPagar,
      pago_ate: g.pago_ate,
      lancamentos: lancs
        .filter((x) => x.motoboy_id === g.motoboy_id)
        .map((x) => ({
          id: x.id, data: x.data, tipo: x.tipo, pedido_id: x.pedido_id,
          valor_centavos: x.valor_centavos, descricao: x.descricao, criado_em: x.criado_em,
        })),
      cancelados: cancelados
        .filter((x) => x.motoboy_id === g.motoboy_id)
        .map((x) => ({ pedido_id: x.pedido_id, codigo: x.codigo, total_centavos: x.total_centavos, motivo: x.motivo })),
    }
  }

  async function motoboyExistente(exec: Executor, a: Ator, id: string): Promise<void> {
    if (!(await repo.motoboyDaLoja(exec, a.lojaId, id))) throw naoEncontrado('Motoboy não encontrado')
  }

  return {
    // --- Fornecedores ---
    async listarFornecedores(a: Ator, incluirInativos: boolean) {
      const linhas = await repo.listarFornecedores(pool, a.lojaId, incluirInativos)
      return { itens: linhas.map(fornecedorSaida) }
    },

    async obterFornecedor(a: Ator, id: string) {
      return fornecedorSaida(await fornecedorExistente(a, id))
    },

    async criarFornecedor(a: Ator, e: FornecedorNovo): Promise<FornecedorDto> {
      const telefoneCifrado = cifrarTelefone(e.telefone) ?? null
      const criado = await comTransacao(pool, async (tx) => {
        const f = await escrita.inserirFornecedor(tx, a.lojaId, {
          nome: e.nome,
          documento: e.documento ?? null,
          telefoneCifrado,
          observacoes: e.observacoes ?? null,
        })
        if (!f) throw regraNegocio('fornecedor_nao_criado', 'Não foi possível criar o fornecedor')
        await evento(tx, a, 'fornecedor.criado', 'fornecedor', f.id)
        return f
      })
      return fornecedorSaida(criado)
    },

    async atualizarFornecedor(a: Ator, id: string, p: FornecedorPatch): Promise<FornecedorDto> {
      await fornecedorExistente(a, id)
      const atualizado = await comTransacao(pool, async (tx) => {
        const f = await escrita.atualizarFornecedor(tx, a.lojaId, id, {
          nome: p.nome,
          documento: p.documento,
          telefoneCifrado: cifrarTelefone(p.telefone),
          observacoes: p.observacoes,
          ativo: p.ativo,
        })
        if (!f) throw naoEncontrado('Fornecedor não encontrado')
        await evento(tx, a, 'fornecedor.atualizado', 'fornecedor', id)
        return f
      })
      return fornecedorSaida(atualizado)
    },

    async alterarAtivoFornecedor(a: Ator, id: string, ativar: boolean): Promise<FornecedorDto> {
      const f = await fornecedorExistente(a, id)
      if (f.ativo === ativar) {
        throw conflito(
          ativar ? 'fornecedor_ja_ativo' : 'fornecedor_ja_inativo',
          ativar ? 'Fornecedor já está ativo' : 'Fornecedor já está arquivado',
        )
      }
      const atualizado = await comTransacao(pool, async (tx) => {
        const r = await escrita.atualizarFornecedor(tx, a.lojaId, id, { ativo: ativar })
        if (!r) throw naoEncontrado('Fornecedor não encontrado')
        await evento(tx, a, ativar ? 'fornecedor.ativado' : 'fornecedor.desativado', 'fornecedor', id)
        return r
      })
      return fornecedorSaida(atualizado)
    },

    /** Telefone decifrado do fornecedor (dono/gerente na rota). Auditado SEM o valor. */
    async revelarTelefone(a: Ator, id: string) {
      const f = await fornecedorExistente(a, id)
      if (!f.telefone_cifrado) throw naoEncontrado('Telefone não disponível')
      const telefone = cifra.decifrar(f.telefone_cifrado).toString('utf8')
      await evento(pool, a, 'fornecedor.telefone_revelado', 'fornecedor', id)
      return { telefone }
    },

    // --- Contas a pagar (lancamentos manuais) ---
    async listarContas(a: Ator, f: repo.ContasFiltro) {
      // As contas fixas do mes aparecem sozinhas: cria o que faltar antes de listar (idempotente).
      await escrita.materializarRecorrencias(pool, a.lojaId)
      const linhas = await repo.listarContas(pool, a.lojaId, f)
      return { itens: linhas.map(contaSaida) }
    },

    async criarConta(a: Ator, e: ContaPagarNovo): Promise<ContaPagarDto> {
      // O credor é opcional. Quando vem, precisa existir e ser da loja; o credor_tipo casa com a FK certa.
      // Sem credor, o texto livre "Para quem" (opcional) descreve o destinatário.
      const credorTipo = e.credor_tipo ?? null
      const credorId = e.credor_id ?? null
      if (credorTipo === 'fornecedor' && credorId) {
        const f = await repo.fornecedorDaLoja(pool, a.lojaId, credorId)
        if (!f) throw naoEncontrado('Fornecedor não encontrado')
        if (!f.ativo) throw regraNegocio('fornecedor_inativo', 'Fornecedor arquivado; reative-o para lançar')
      } else if (credorTipo === 'pessoa' && credorId) {
        const p = await repo.pessoaDaLoja(pool, a.lojaId, credorId)
        if (!p) throw naoEncontrado('Pessoa não encontrada')
      }
      if (e.repetir && !e.vencimento) {
        throw regraNegocio('vencimento_obrigatorio', 'Para repetir a conta, informe a data do primeiro vencimento.')
      }
      const id = await comTransacao(pool, async (tx) => {
        const recorrenciaId = e.repetir && e.vencimento
          ? await escrita.inserirRecorrencia(tx, {
              lojaId: a.lojaId, credorTipo, credorId, paraQuem: e.para_quem ?? null, descricao: e.descricao,
              valorCentavos: e.valor_centavos, vencimento: e.vencimento, userId: a.userId, periodo: e.repetir,
            })
          : null
        const { id, criado } = await escrita.inserirConta(tx, {
          recorrenciaId,
          lojaId: a.lojaId,
          credorTipo,
          credorId,
          paraQuem: e.para_quem ?? null,
          descricao: e.descricao,
          valorCentavos: e.valor_centavos,
          vencimento: e.vencimento ?? null,
          competencia: e.competencia ?? null,
          userId: a.userId,
          chaveIdempotencia: recorrenciaId && e.vencimento
            ? escrita.chaveRepeticao(recorrenciaId, e.vencimento, e.repetir)
            : (e.chave_idempotencia ?? null),
        })
        // Reenvio com a mesma chave (duplo-clique/retry): nada de novo gravado, nao registra evento.
        if (criado) {
          await evento(tx, a, 'conta_pagar.criada', 'conta_pagar', id, {
            credor_tipo: credorTipo, valor_centavos: e.valor_centavos,
          })
        }
        return id
      })
      return contaPorId(a, id)
    },

    /** Edita a conta so enquanto `a_pagar`; depois de paga, 409. Serializa com o pagar por FOR UPDATE. */
    async atualizarConta(a: Ator, id: string, p: ContaPagarPatch): Promise<ContaPagarDto> {
      await comTransacao(pool, async (tx) => {
        const c = await escrita.travarConta(tx, a.lojaId, id)
        if (!c) throw naoEncontrado('Conta não encontrada')
        if (c.status === 'pago') throw conflito('conta_ja_paga', 'Conta já paga; não é mais editável')
        await escrita.atualizarConta(tx, a.lojaId, id, {
          descricao: p.descricao,
          valorCentavos: p.valor_centavos,
          vencimento: p.vencimento,
          competencia: p.competencia,
        })
        await evento(tx, a, 'conta_pagar.atualizada', 'conta_pagar', id)
      })
      return contaPorId(a, id)
    },

    /** Para de repetir a conta fixa: as próximas não são criadas; as já criadas ficam. */
    async pararRepeticao(a: Ator, id: string): Promise<ContaPagarDto> {
      await comTransacao(pool, async (tx) => {
        const c = await escrita.travarConta(tx, a.lojaId, id)
        if (!c) throw naoEncontrado('Conta não encontrada')
        const parou = await escrita.pararRecorrencia(tx, a.lojaId, id)
        if (!parou) throw regraNegocio('conta_sem_repeticao', 'Esta conta não tem repetição ativa.')
        await evento(tx, a, 'conta_pagar.repeticao_parada', 'conta_pagar', id)
      })
      return contaPorId(a, id)
    },

    /** Marca como paga. Idempotente; recusa (409) se o valor mudou desde o que o dono viu. */
    async pagarConta(a: Ator, id: string, valorVisto: number): Promise<ContaPagarDto> {
      await comTransacao(pool, async (tx) => {
        const c = await escrita.travarConta(tx, a.lojaId, id)
        if (!c) throw naoEncontrado('Conta não encontrada')
        if (c.status === 'pago') return
        if (c.valor_centavos !== valorVisto) {
          throw conflito('total_divergente', 'O valor da conta mudou; revise antes de pagar')
        }
        await escrita.marcarContaPaga(tx, a.lojaId, id, a.userId)
        await evento(tx, a, 'conta_pagar.paga', 'conta_pagar', id, { valor_centavos: valorVisto })
      })
      return contaPorId(a, id)
    },

    // --- Acerto do motoboy por periodo ---

    /** Acerto de [de,ate]: materializa as entregas e devolve o breakdown por regime (total DERIVADO). */
    async acertoPeriodo(a: Ator, de: string, ate: string): Promise<AcertoPeriodoDto> {
      validarPeriodoAcerto(de, ate)
      await comTransacao(pool, (tx) => escrita.materializarEntregasPeriodo(tx, a.lojaId, de, ate))
      const [agregados, lancs, cancelados] = await Promise.all([
        repo.acertosDoPeriodo(pool, a.lojaId, de, ate),
        repo.lancamentosDoPeriodo(pool, a.lojaId, de, ate),
        repo.canceladosDoPeriodo(pool, a.lojaId, de, ate),
      ])
      const meses = mesesDoPeriodo(de, ate, hojeSp())
      const linhas = agregados.map((g) => montarLinhaAcerto(g, meses, lancs, cancelados))
      return { de, ate, total_centavos: linhas.reduce((s, l) => s + l.total_centavos, 0), linhas }
    },

    /**
     * Acerto somado da CONTA: a mesma pessoa em varias lojas vira um motoboy so, com o total, o
     * detalhe por loja e a loja de cada entrega. So leitura: pagar e ajustar seguem por loja.
     * `lojaIds` ja vem filtrado pelo escopo e pela permissao (nunca por entrada do cliente).
     */
    async acertoConta(lojaIds: string[], de: string, ate: string): Promise<AcertoContaDto> {
      validarPeriodoAcerto(de, ate)
      for (const lojaId of lojaIds) await comTransacao(pool, (tx) => escrita.materializarEntregasPeriodo(tx, lojaId, de, ate))
      const [agregados, lancs, problemas, depois] = await Promise.all([
        repo.acertosDasLojas(pool, lojaIds, de, ate),
        repo.lancamentosDasLojas(pool, lojaIds, de, ate),
        repo.problemasDasLojas(pool, lojaIds, de, ate),
        repo.pendenteDepoisDoPeriodo(pool, lojaIds, ate),
      ])
      const qtdProblemas = new Map(problemas.map((x) => [x.motoboy_id, x.qtd]))
      const meses = mesesDoPeriodo(de, ate, hojeSp())
      const grupos = new Map<string, AcertoContaDto['motoboys'][number]>()
      for (const g of agregados) {
        const { fixo, total } = calcularAcerto(g, meses)
        const m = grupos.get(g.motoboy_conta_id) ?? {
          motoboy_conta_id: g.motoboy_conta_id, motoboy_nome: g.motoboy_nome, qtd_entregas: 0, qtd_entregas_a_pagar: 0, entregas_sem_taxa: 0,
          pedidos_com_problema: 0, total_centavos: 0, a_pagar_centavos: 0, lojas: [], lancamentos: [],
        }
        m.qtd_entregas += g.qtd_entregas
        m.entregas_sem_taxa += lancs.filter((x) => x.motoboy_id === g.motoboy_id && x.tipo === 'entrega' && x.valor_centavos === 0).length
        m.pedidos_com_problema += qtdProblemas.get(g.motoboy_id) ?? 0
        const aPagar = calcularAPagar(g)
        const sit = situacaoPagamento(g)
        m.qtd_entregas_a_pagar += g.qtd_abertas
        m.total_centavos += total
        m.a_pagar_centavos += aPagar
        m.lojas.push({
          loja_id: g.loja_id, loja_nome: g.loja_nome, motoboy_id: g.motoboy_id, regime_pagamento: g.regime_pagamento,
          qtd_entregas: g.qtd_entregas, entregas_centavos: g.entregas_centavos, fixo_centavos: fixo,
          ajustes_centavos: g.ajustes_centavos, total_centavos: total, a_pagar_centavos: aPagar, pago: sit.pago,
        })
        m.lancamentos.push(...lancs.filter((x) => x.motoboy_id === g.motoboy_id).map((x) => ({
          id: x.id, data: x.data, tipo: x.tipo, pedido_id: x.pedido_id, valor_centavos: x.valor_centavos,
          descricao: x.descricao, criado_em: x.criado_em, loja_id: x.loja_id, loja_nome: x.loja_nome,
        })))
        grupos.set(g.motoboy_conta_id, m)
      }
      const motoboys = [...grupos.values()].map((m) => ({
        ...m, lancamentos: m.lancamentos.sort((x, y) => x.data.localeCompare(y.data) || x.id.localeCompare(y.id)),
      }))
      return {
        de, ate, total_centavos: motoboys.reduce((s, m) => s + m.total_centavos, 0),
        a_pagar_centavos: motoboys.reduce((s, m) => s + m.a_pagar_centavos, 0),
        depois_centavos: depois.centavos, depois_a_partir_de: depois.aPartirDe, motoboys,
      }
    },

    /** Ajuste manual no acerto (append-only, valor com sinal). Entra no saldo e sai no proximo acerto pago. */
    async lancarAjuste(a: Ator, e: AcertoAjusteNovo) {
      await motoboyExistente(pool, a, e.motoboy_id)
      const hoje = hojeSp()
      const data = e.data ?? hoje
      if (data > hoje) throw regraNegocio('data_futura', 'A data do lançamento não pode ser futura')
      const lanc = await comTransacao(pool, async (tx) => {
        await escrita.travarAcertoMotoboy(tx, e.motoboy_id)
        const { lancamento, criado } = await escrita.inserirAjuste(tx, {
          lojaId: a.lojaId, motoboyId: e.motoboy_id, data, valorCentavos: e.valor_centavos,
          descricao: e.descricao, userId: a.userId, chaveIdempotencia: e.chave_idempotencia ?? null,
        })
        // Reenvio com a mesma chave (duplo-clique/retry): nada de novo gravado, nao registra evento.
        if (criado) {
          await evento(tx, a, 'acerto_motoboy.ajuste', 'motoboy', e.motoboy_id, {
            lancamento_id: lancamento.id, data, valor_centavos: e.valor_centavos,
          })
        }
        return lancamento
      })
      return {
        id: lanc.id, data: lanc.data, tipo: 'ajuste' as const, pedido_id: null,
        valor_centavos: lanc.valor_centavos, descricao: lanc.descricao, criado_em: lanc.criado_em,
      }
    },

    /**
     * Paga o SALDO do motoboy: todo lancamento ainda sem acerto, em qualquer data. Trava, materializa as
     * entregas, recomputa o total e congela. O periodo (de/ate) do corpo e so o que a tela mostrava: nao
     * muda o que se paga. 409 se o total visto divergir do saldo.
     */
    async pagarAcerto(a: Ator, e: PagarAcertoNovo): Promise<AcertoPagoDto> {
      const acerto = await comTransacao(pool, async (tx) => {
        await escrita.travarAcertoMotoboy(tx, e.motoboy_id)
        await motoboyExistente(tx, a, e.motoboy_id)
        await escrita.materializarEntregasMotoboy(tx, a.lojaId, e.motoboy_id)
        const hoje = hojeSp()
        const g = await repo.acertoDoMotoboy(tx, a.lojaId, e.motoboy_id, hoje, hoje)
        const total = g ? calcularAPagar(g) : 0
        if (total !== e.total_centavos) {
          throw conflito('total_divergente', 'O saldo do motoboy mudou; revise antes de pagar')
        }
        const janela = await escrita.janelaDoSaldo(tx, a.lojaId, e.motoboy_id)
        if (!janela?.de) throw conflito('sem_saldo', 'Não há nada em aberto para pagar a este motoboy')
        const pago = await escrita.inserirAcertoPago(tx, {
          lojaId: a.lojaId, motoboyId: e.motoboy_id, de: janela.de, ate: janela.ate ?? janela.de,
          totalCentavos: total, userId: a.userId,
        })
        const cobertos = await escrita.cobrirLancamentos(tx, a.lojaId, e.motoboy_id, pago.id)
        await evento(tx, a, 'acerto_motoboy.pago', 'acerto_motoboy', pago.id, {
          total_centavos: total, lancamentos: cobertos,
        })
        return pago
      })
      return {
        id: acerto.id,
        motoboy_id: e.motoboy_id,
        periodo_inicio: acerto.periodo_inicio,
        periodo_fim: acerto.periodo_fim,
        total_pago_centavos: acerto.total_pago_centavos,
        pago_em: acerto.pago_em,
      }
    },
  }
}

export type ServicoContasPagar = ReturnType<typeof criarServicoContasPagar>
