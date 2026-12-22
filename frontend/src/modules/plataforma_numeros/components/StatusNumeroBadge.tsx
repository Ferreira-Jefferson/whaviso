// Selo do estado do numero de WhatsApp. Primitivo LOCAL do modulo (modulo nunca importa modulo).
// So mostra o estado que a api resolveu (codigo, rotulo e tom); nunca deduz de status/verificado.
// O significado nunca depende so da cor: sempre leva texto (base no primitivo Badge).
import { Badge } from '@/shared/ui'
import type { EstadoNumero } from '@/shared/contracts/_generated/numero_estado'

export function StatusNumeroBadge({ estado }: { estado: EstadoNumero }) {
  return <Badge tom={estado.tom}>{estado.rotulo}</Badge>
}
