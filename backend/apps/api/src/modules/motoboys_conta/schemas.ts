// Contratos de borda do modulo motoboys_conta. Fonte unica: @whaviso/shared/contracts (o codegen
// reemite para o front). Aqui ficam so os parametros de rota.
import { z } from 'zod'
import { UuidSchema } from '@whaviso/shared/contracts'

export {
  MotoboyContaAtenderEntrada,
  MotoboyContaListaSaida,
  MotoboyContaUnirEntrada,
  TrazerDeLojaEntrada,
  TrazerDeLojaSaida,
  type MotoboyContaListaSaida as MotoboyContaListaDto,
} from '@whaviso/shared/contracts'

export const IdParams = z.strictObject({ id: UuidSchema })
export const LojaParams = z.strictObject({ id: UuidSchema, lojaId: UuidSchema })
