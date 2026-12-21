// Contratos de borda do modulo caixa. Fonte unica: @whaviso/shared/contracts (o codegen reemite
// para o front). Aqui fica apenas o parametro de rota :id.
import { z } from 'zod'

export {
  CaixaAbrirEntrada,
  MovimentoEntrada,
  CaixaFecharEntrada,
  CaixaSaida,
  SessaoAbertaSaida,
  MovimentoSaida,
  CaixaRelatorioSaida,
  FiadoBaixaEntrada,
  FiadoCandidatosSaida,
  FiadoListaSaida,
  FiadoMarcadoSaida,
  type FiadoItem,
  tipoMovimentoCaixa,
  formaPagamento,
  statusCaixa,
  type TipoMovimentoCaixa,
  type FormaPagamento,
  type StatusCaixa,
} from '@whaviso/shared/contracts'

export const IdParams = z.strictObject({ id: z.uuid() })
export const PedidoIdParams = z.strictObject({ pedidoId: z.uuid() })
/** Filtro opcional do fiado em aberto: só as dívidas de um cliente (usado pela ficha do cliente). */
export const FiadoListaQuery = z.strictObject({ cliente_id: z.uuid().optional() })
