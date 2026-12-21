// Regra do modulo caixa (PDV). Sem acesso HTTP aqui; erros de dominio via shared/http_errors.
// Nenhum dado pessoal vai para log, evento ou auditoria. Dinheiro sempre em centavos (int).
import { comTransacao, ErroBanco, type Pool } from '@whaviso/shared/db'
import { conflito, naoEncontrado, regraNegocio } from '../../shared/http_errors'
import * as repo from './repo'
import type { CaixaLinha, MovimentoLinha, TotaisFormas, TotaisLinha } from './repo'
import type {
  CaixaAbrirEntrada, CaixaFecharEntrada, CaixaRelatorioSaida, CaixaSaida, FiadoCandidatosSaida,
  FiadoListaSaida, FiadoMarcadoSaida, FormaPagamento, MovimentoEntrada, MovimentoSaida,
} from './schemas'

export interface Ator {
  lojaId: string
  userId: string
}

function paraCaixa(l: CaixaLinha): CaixaSaida {
  return {
    id: l.id,
    status: l.status,
    aberto_por_user_id: l.aberto_por_user_id,
    aberto_em: l.aberto_em,
    saldo_inicial_centavos: l.saldo_inicial_centavos,
    fechado_por_user_id: l.fechado_por_user_id,
    fechado_em: l.fechado_em,
    saldo_informado_centavos: l.saldo_informado_centavos,
    saldo_calculado_centavos: l.saldo_calculado_centavos,
    diferenca_centavos: l.diferenca_centavos,
    observacoes: l.observacoes,
  }
}

function paraMovimento(m: MovimentoLinha): MovimentoSaida {
  return {
    id: m.id,
    caixa_id: m.caixa_id,
    tipo: m.tipo,
    forma_pagamento: m.forma_pagamento,
    valor_centavos: m.valor_centavos,
    pedido_id: m.pedido_id,
    motivo: m.motivo,
    criado_por_user_id: m.criado_por_user_id,
    criado_em: m.criado_em,
  }
}

/**
 * Dinheiro esperado na gaveta: saldo_inicial + suprimentos + vendas em dinheiro do caixa
 * + pedidos pagos em dinheiro + fiado recebido em dinheiro - sangrias.
 * O dinheiro do delivery e do fiado entra na gaveta quando o motoboy ou o cliente paga.
 */
function saldoEsperadoDinheiro(saldoInicial: number, t: TotaisLinha, extraDinheiro = 0): number {
  return saldoInicial + t.total_suprimentos + t.venda_dinheiro + extraDinheiro - t.total_sangrias
}

const FORMAS = ['dinheiro', 'credito', 'debito', 'pix', 'outro'] as const
const somaFormas = (...v: TotaisFormas[]): TotaisFormas => {
  const r = { dinheiro: 0, credito: 0, debito: 0, pix: 0, outro: 0 }
  for (const x of v) for (const f of FORMAS) r[f] += x[f]
  return r
}
const totalFormas = (t: TotaisFormas): number => FORMAS.reduce((a, f) => a + t[f], 0)

export function criarServicoCaixa(pool: Pool) {
  async function sessaoAbertaOuNula(a: Ator): Promise<{ caixa: CaixaSaida | null }> {
    const c = await repo.obterSessaoAberta(pool, a.lojaId)
    return { caixa: c ? paraCaixa(c) : null }
  }

  /** Último caixa fechado: deixa a conferência consultável depois de sair da tela (joana-r12-002). */
  async function ultimoFechado(a: Ator): Promise<{ caixa: CaixaSaida | null }> {
    const c = await repo.obterUltimoFechado(pool, a.lojaId)
    return { caixa: c ? paraCaixa(c) : null }
  }

  async function caixaDaLoja(a: Ator, id: string): Promise<CaixaLinha> {
    const c = await repo.obterCaixa(pool, a.lojaId, id)
    if (!c) throw naoEncontrado('Caixa não encontrado')
    return c
  }

  /** Tudo que entrou no turno fora do lançamento manual: pedidos pagos e fiado recebido. */
  async function turno(a: Ator, caixa: CaixaLinha, fim: Date) {
    const inicio = new Date(caixa.contar_desde ?? caixa.aberto_em)
    const [pedidos, fiadoRecebido, fiado, problemas, cancelados, abertos, problemaAberto, motoboys] = await Promise.all([
      repo.pedidosPagosNoTurno(pool, a.lojaId, inicio, fim),
      repo.fiadoRecebidoNoTurno(pool, a.lojaId, inicio, fim),
      repo.fiadoResumo(pool, a.lojaId, inicio, fim),
      repo.problemasNoTurno(pool, a.lojaId, inicio, fim),
      repo.problemasNoTurno(pool, a.lojaId, inicio, fim, 'cancelado'),
      repo.pedidosAbertos(pool, a.lojaId),
      repo.pedidosProblemaAbertos(pool, a.lojaId),
      repo.dinheiroComMotoboys(pool, a.lojaId, inicio, fim),
    ])
    return { pedidos, fiadoRecebido, fiado, problemas, cancelados, abertos, problemaAberto, motoboys }
  }

  async function abrir(a: Ator, b: CaixaAbrirEntrada): Promise<CaixaSaida> {
    // Pre-checagem amigavel; o indice parcial unico garante a corrida (so UMA sessao aberta).
    if (await repo.obterSessaoAberta(pool, a.lojaId)) {
      throw conflito('caixa_ja_aberto', 'Já existe um caixa aberto nesta loja; feche-o antes de abrir outro')
    }
    try {
      const c = await comTransacao(pool, async (tx) => {
        // O caixa já nasce contando desde o último fechamento: o que entrou com o caixa fechado vem junto.
        const contarDesde = await repo.limiteAntesDaAbertura(tx, a.lojaId, { id: null, aberto_em: new Date() })
        const novo = await repo.abrir(tx, a.lojaId, {
          abertoPor: a.userId, saldoInicial: b.saldo_inicial_centavos, contarDesde,
        })
        await repo.registrarEvento(tx, {
          lojaId: a.lojaId, tipo: 'caixa.aberto', entidade: 'caixa', entidadeId: novo!.id,
          detalhes: { user_id: a.userId, saldo_inicial_centavos: b.saldo_inicial_centavos },
        })
        return novo!
      })
      return paraCaixa(c)
    } catch (e) {
      if (e instanceof ErroBanco && e.tipo === 'unique') {
        throw conflito('caixa_ja_aberto', 'Já existe um caixa aberto nesta loja; feche-o antes de abrir outro')
      }
      throw e
    }
  }

  async function registrar(a: Ator, caixaId: string, b: MovimentoEntrada): Promise<MovimentoSaida> {
    const caixa = await caixaDaLoja(a, caixaId)
    if (caixa.status !== 'aberto') throw conflito('caixa_fechado', 'O caixa está fechado; abra um novo para lançar')

    const positivo = b.tipo === 'venda' || b.tipo === 'sangria' || b.tipo === 'suprimento'
    if (positivo && b.valor_centavos <= 0) {
      throw regraNegocio('valor_invalido', 'Valor deve ser maior que zero')
    }
    if (b.tipo === 'ajuste' && b.valor_centavos === 0) {
      throw regraNegocio('valor_invalido', 'Ajuste não pode ser zero')
    }
    // forma_pagamento so faz sentido na venda (o check do banco tambem obriga).
    if (b.tipo === 'venda' && !b.forma_pagamento) {
      throw regraNegocio('forma_obrigatoria', 'Venda exige a forma de pagamento')
    }
    if (b.tipo !== 'venda' && b.forma_pagamento) {
      throw regraNegocio('forma_nao_aplicavel', 'Forma de pagamento só se aplica a venda')
    }
    if (b.tipo === 'ajuste' && !b.motivo) {
      throw regraNegocio('motivo_obrigatorio', 'Ajuste exige um motivo')
    }
    // pedido_id so se vincula a venda e tem que ser da loja.
    // INTENCIONAL (design de PDV): quando ha pedido_id, o valor_centavos NAO e conferido contra o
    // total do pedido. A gaveta e fisica e o lancamento e legitimo em pagamento parcial, split,
    // troco e gorjeta, entao o operador digita o valor efetivamente recebido. Conferir contra o
    // total do pedido quebraria esses fluxos. Nao mudar sem rever a regra de negocio do PDV.
    const pedidoId = b.tipo === 'venda' ? (b.pedido_id ?? null) : null
    if (pedidoId && !(await repo.pedidoDaLoja(pool, a.lojaId, pedidoId))) {
      throw naoEncontrado('Pedido não encontrado')
    }

    const m = await comTransacao(pool, async (tx) => {
      // Re-trava e reconfere o status DENTRO da tx: a checagem acima foi fora dela, e o caixa pode
      // ter sido fechado em concorrencia. Serializa com `fechar` pelo row lock do caixa.
      const travado = await repo.travarCaixa(tx, a.lojaId, caixaId)
      if (!travado || travado.status !== 'aberto') {
        throw conflito('caixa_fechado', 'O caixa está fechado; abra um novo para lançar')
      }
      const { movimento, criado } = await repo.inserirMovimento(tx, a.lojaId, caixaId, {
        tipo: b.tipo,
        formaPagamento: b.tipo === 'venda' ? b.forma_pagamento! : null,
        valor: b.valor_centavos,
        pedidoId,
        motivo: b.motivo ?? null,
        criadoPor: a.userId,
        chaveIdempotencia: b.chave_idempotencia ?? null,
      })
      // Reenvio com a mesma chave (duplo-clique/retry): nada de novo gravado, nao registra evento.
      if (criado) {
        await repo.registrarEvento(tx, {
          lojaId: a.lojaId, tipo: 'caixa.movimento', entidade: 'movimento_caixa', entidadeId: movimento.id,
          detalhes: { user_id: a.userId, caixa_id: caixaId, tipo: b.tipo, valor_centavos: b.valor_centavos },
        })
      }
      return movimento
    })
    return paraMovimento(m)
  }

  async function fechar(a: Ator, caixaId: string, b: CaixaFecharEntrada): Promise<CaixaSaida> {
    const caixa = await caixaDaLoja(a, caixaId)
    if (caixa.status !== 'aberto') throw conflito('caixa_fechado', 'Este caixa já foi fechado')
    const t = await repo.totais(pool, a.lojaId, caixaId)
    const tr = await turno(a, caixa, new Date())
    const calculado = saldoEsperadoDinheiro(
      caixa.saldo_inicial_centavos, t, tr.pedidos.porForma.dinheiro + tr.fiadoRecebido.dinheiro,
    )
    const diferenca = b.saldo_informado_centavos - calculado

    const fechado = await comTransacao(pool, async (tx) => {
      const r = await repo.fechar(tx, a.lojaId, caixaId, {
        fechadoPor: a.userId,
        saldoInformado: b.saldo_informado_centavos,
        saldoCalculado: calculado,
        diferenca,
        observacoes: b.observacoes ?? null,
      })
      if (!r) throw conflito('caixa_fechado', 'O caixa mudou de status, atualize a tela')
      await repo.registrarEvento(tx, {
        lojaId: a.lojaId, tipo: 'caixa.fechado', entidade: 'caixa', entidadeId: caixaId,
        detalhes: { user_id: a.userId, diferenca_centavos: diferenca },
      })
      return r
    })
    return paraCaixa(fechado)
  }

  /** Inclui no turno os pedidos entregues antes da abertura (mesmo dia, sem repetir o caixa anterior). */
  async function incluirAnteriores(a: Ator, caixaId: string): Promise<CaixaSaida> {
    const caixa = await caixaDaLoja(a, caixaId)
    if (caixa.status !== 'aberto') throw conflito('caixa_fechado', 'Este caixa já foi fechado')
    if (caixa.contar_desde) return paraCaixa(caixa)
    const desde = await repo.limiteAntesDaAbertura(pool, a.lojaId, caixa)
    const r = await comTransacao(pool, async (tx) => {
      const c = await repo.definirContarDesde(tx, a.lojaId, caixaId, desde)
      if (!c) throw conflito('caixa_fechado', 'O caixa mudou de status, atualize a tela')
      await repo.registrarEvento(tx, {
        lojaId: a.lojaId, tipo: 'caixa.incluiu_anteriores', entidade: 'caixa', entidadeId: caixaId,
        detalhes: { user_id: a.userId },
      })
      return c
    })
    return paraCaixa(r)
  }

  async function relatorio(a: Ator, caixaId: string): Promise<CaixaRelatorioSaida> {
    const caixa = await caixaDaLoja(a, caixaId)
    const fim = caixa.fechado_em ? new Date(caixa.fechado_em) : new Date()
    const [t, movimentos, tr] = await Promise.all([
      repo.totais(pool, a.lojaId, caixaId),
      repo.listarMovimentos(pool, a.lojaId, caixaId),
      turno(a, caixa, fim),
    ])
    const doCaixa: TotaisFormas = {
      dinheiro: t.venda_dinheiro, credito: t.venda_credito, debito: t.venda_debito, pix: t.venda_pix, outro: t.venda_outro,
    }
    // O que entrou com o caixa fechado. Com `contar_desde`, já está nos totais e a linha só mostra o valor.
    // Caixa antigo, sem `contar_desde`: fica fora da conta até o dono incluir.
    const incluido = caixa.contar_desde !== null
    const antes = await repo.pedidosPagosNoTurno(
      pool, a.lojaId, incluido ? new Date(caixa.contar_desde!) : await repo.limiteAntesDaAbertura(pool, a.lojaId, caixa),
      new Date(caixa.aberto_em),
    )
    const total = somaFormas(doCaixa, tr.pedidos.porForma, tr.fiadoRecebido)
    const totalPedidos = totalFormas(tr.pedidos.porForma)
    const totalFiadoRecebido = totalFormas(tr.fiadoRecebido)
    return {
      caixa: paraCaixa(caixa),
      totais_por_forma: doCaixa,
      pedidos_por_forma: tr.pedidos.porForma,
      qtd_pedidos: tr.pedidos.qtd,
      fiado_recebido_por_forma: tr.fiadoRecebido,
      total_por_forma: total,
      total_recebido_centavos: totalFormas(total),
      antes_da_abertura: {
        qtd: antes.qtd, total_centavos: totalFormas(antes.porForma), incluido,
        qtd_entregues: antes.qtdEntregues, total_entregues_centavos: antes.totalEntregues,
      },
      por_origem: {
        balcao: t.total_vendas - t.venda_salao,
        salao: t.venda_salao,
        delivery: totalPedidos,
        fiado_recebido: totalFiadoRecebido,
      },
      pedidos_com_problema: {
        qtd: tr.problemas.qtd, total_centavos: tr.problemas.total, pago_online_centavos: tr.problemas.pagoOnline,
        sinal_pago_centavos: tr.problemas.sinal,
      },
      pedidos_cancelados: {
        qtd: tr.cancelados.qtd, total_centavos: tr.cancelados.total, pago_online_centavos: tr.cancelados.pagoOnline,
        sinal_pago_centavos: tr.cancelados.sinal,
      },
      // Sinal e Pix recebidos de pedido cancelado: o dono precisa devolver.
      a_devolver: {
        qtd: tr.cancelados.qtdComValor, total_centavos: tr.cancelados.pagoOnline + tr.cancelados.sinal,
      },
      com_motoboys: {
        entregas_qtd: tr.motoboys.entregasQtd, dinheiro_entregue_centavos: tr.motoboys.entregueTotal,
        na_rua_corridas_qtd: tr.motoboys.naRuaCorridas, na_rua_dinheiro_centavos: tr.motoboys.naRuaTotal,
      },
      sem_forma_informada: { qtd: tr.pedidos.semForma.qtd, total_centavos: tr.pedidos.semForma.total },
      pedidos_abertos: { qtd: tr.abertos.qtd, total_centavos: tr.abertos.total },
      pedidos_problema_abertos: {
        qtd: tr.problemaAberto.qtd, total_centavos: tr.problemaAberto.total, codigos: tr.problemaAberto.codigos,
      },
      fiado_marcado_centavos: tr.fiado.marcado,
      fiado_marcado_quitado_centavos: tr.fiado.quitado,
      fiado_em_aberto_centavos: tr.fiado.em_aberto,
      fiado_em_aberto_qtd: tr.fiado.qtd_aberto,
      total_vendas_centavos: t.total_vendas,
      total_suprimentos_centavos: t.total_suprimentos,
      total_sangrias_centavos: t.total_sangrias,
      total_ajustes_centavos: t.total_ajustes,
      saldo_esperado_dinheiro_centavos: saldoEsperadoDinheiro(
        caixa.saldo_inicial_centavos, t, tr.pedidos.porForma.dinheiro + tr.fiadoRecebido.dinheiro,
      ),
      qtd_movimentos: t.qtd,
      movimentos: movimentos.map(paraMovimento),
    }
  }

  // ---- Fiado: cliente que paga depois ------------------------------------------------------

  async function fiadoLista(a: Ator, clienteId?: string): Promise<FiadoListaSaida> {
    const itens = await repo.listarFiado(pool, a.lojaId, clienteId)
    return { itens, total_centavos: itens.reduce((s, i) => s + i.total_centavos, 0) }
  }

  async function fiadoCandidatos(a: Ator): Promise<FiadoCandidatosSaida> {
    return { itens: await repo.listarCandidatosFiado(pool, a.lojaId) }
  }

  async function fiadoMarcar(a: Ator, pedidoId: string): Promise<FiadoMarcadoSaida> {
    const r = await comTransacao(pool, async (tx) => {
      const m = await repo.marcarFiado(tx, a.lojaId, pedidoId)
      if (m.ok) {
        await repo.registrarEvento(tx, {
          lojaId: a.lojaId, tipo: 'caixa.fiado_marcado', entidade: 'pedido', entidadeId: pedidoId,
          detalhes: { user_id: a.userId },
        })
      }
      return m
    })
    if (r.ok) return { pedido_id: pedidoId, fiado_em: r.fiado_em, fiado_baixa_em: null }
    if (r.motivo === 'nao_encontrado') throw naoEncontrado('Pedido não encontrado')
    if (r.motivo === 'ja_fiado') throw conflito('fiado_ja_marcado', 'Este pedido já está marcado como fiado')
    if (r.motivo === 'ja_pago') {
      throw conflito('pedido_ja_pago', 'Este pedido já foi pago no caixa ou online, não dá para marcar como fiado')
    }
    throw regraNegocio('pedido_status_invalido', 'Este pedido não pode virar fiado (rascunho ou com problema)')
  }

  async function fiadoBaixa(a: Ator, pedidoId: string, forma: FormaPagamento): Promise<FiadoMarcadoSaida> {
    const r = await comTransacao(pool, async (tx) => {
      const b = await repo.baixarFiado(tx, a.lojaId, pedidoId, forma)
      if (b.ok) {
        await repo.registrarEvento(tx, {
          lojaId: a.lojaId, tipo: 'caixa.fiado_baixa', entidade: 'pedido', entidadeId: pedidoId,
          detalhes: { user_id: a.userId, forma_pagamento: forma },
        })
      }
      return b
    })
    if (r.ok) return { pedido_id: pedidoId, fiado_em: r.fiado_em, fiado_baixa_em: r.fiado_baixa_em }
    if (r.motivo === 'nao_encontrado') throw naoEncontrado('Pedido não encontrado')
    throw conflito('fiado_sem_divida', 'Este pedido não está como fiado em aberto')
  }

  return {
    sessaoAberta: sessaoAbertaOuNula, ultimoFechado, abrir, registrar, fechar, relatorio, incluirAnteriores,
    fiadoLista, fiadoCandidatos, fiadoMarcar, fiadoBaixa,
  }
}

export type ServicoCaixa = ReturnType<typeof criarServicoCaixa>
