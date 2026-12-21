// Relatório de caixa fechado para os testes do módulo. Mude só os campos que o teste usa.
import type { CaixaRelatorioSaida } from '@/shared/contracts/_generated/caixa'

const zero = { dinheiro: 0, credito: 0, debito: 0, pix: 0, outro: 0 }

export function relatorioMock(extra: Partial<CaixaRelatorioSaida> = {}): CaixaRelatorioSaida {
  return {
    caixa: {
      id: '11111111-1111-4111-8111-111111111111', status: 'fechado',
      aberto_por_user_id: '22222222-2222-4222-8222-222222222222', aberto_em: '2026-12-20T15:00:00.000Z',
      saldo_inicial_centavos: 5000, fechado_por_user_id: '22222222-2222-4222-8222-222222222222',
      fechado_em: '2026-12-20T17:30:00.000Z', saldo_informado_centavos: 15000, saldo_calculado_centavos: 15100,
      diferenca_centavos: -100, observacoes: null,
    },
    totais_por_forma: zero, pedidos_por_forma: zero, qtd_pedidos: 0, fiado_recebido_por_forma: zero,
    total_por_forma: zero, total_recebido_centavos: 0,
    por_origem: { balcao: 0, salao: 0, delivery: 0, fiado_recebido: 0 },
    antes_da_abertura: { qtd: 0, total_centavos: 0, incluido: false, qtd_entregues: 0, total_entregues_centavos: 0 },
    pedidos_com_problema: { qtd: 0, total_centavos: 0, pago_online_centavos: 0, sinal_pago_centavos: 0 },
    pedidos_cancelados: { qtd: 0, total_centavos: 0, pago_online_centavos: 0, sinal_pago_centavos: 0 },
    a_devolver: { qtd: 0, total_centavos: 0 },
    sem_forma_informada: { qtd: 0, total_centavos: 0 },
    com_motoboys: { entregas_qtd: 0, dinheiro_entregue_centavos: 0, na_rua_corridas_qtd: 0, na_rua_dinheiro_centavos: 0 },
    pedidos_abertos: { qtd: 0, total_centavos: 0 },
    pedidos_problema_abertos: { qtd: 0, total_centavos: 0, codigos: [] },
    fiado_marcado_centavos: 0, fiado_marcado_quitado_centavos: 0, fiado_em_aberto_centavos: 0, fiado_em_aberto_qtd: 0,
    total_vendas_centavos: 0, total_suprimentos_centavos: 0, total_sangrias_centavos: 0, total_ajustes_centavos: 0,
    saldo_esperado_dinheiro_centavos: 15100, qtd_movimentos: 0, movimentos: [],
    ...extra,
  }
}
