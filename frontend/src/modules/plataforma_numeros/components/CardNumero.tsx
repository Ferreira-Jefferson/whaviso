// Cartao de um numero de WhatsApp de uma loja (visao do operador). Replica o cartao do modulo de
// loja (canais/numeros); modulo nunca importa modulo. Mostra so metadados nao sensiveis (SEC-020):
// identificadores da Meta, status, verificacao e data. O numero em claro e o token NUNCA vem no
// contrato, entao nao ha o que mascarar aqui: o cuidado e nunca exibir mais do que o contrato entrega.
import { Pause, Play, RotateCw, ShieldCheck, Smartphone, Trash2 } from 'lucide-react'
import { Badge, Button, Card, IconChip, cn } from '@/shared/ui'
import { dataHoraPtBR } from '@/shared/format'
import { StatusNumeroBadge } from './StatusNumeroBadge'
import type { NumeroSaida } from '../api'
import type { EstadoNumero } from '@/shared/contracts/_generated/numero_estado'

interface CardNumeroProps {
  numero: NumeroSaida
  /** Alguma acao deste numero esta em andamento (desabilita os botoes). */
  ocupado: boolean
  onPausar: () => void
  onReativar: () => void
  onReconectar: () => void
  onRemover: () => void
}

// Tom do avatar pelo tom do estado que a api resolveu: reforca o estado de relance, sem depender so do selo.
const TOM_AVATAR: Record<EstadoNumero['tom'], 'salvia' | 'ambar' | 'neutro'> = {
  sucesso: 'salvia',
  atencao: 'ambar',
  neutro: 'neutro',
}

export function CardNumero({ numero, ocupado, onPausar, onReativar, onReconectar, onRemover }: CardNumeroProps) {
  const removido = numero.status === 'removido'

  return (
    <Card className={cn('flex flex-col gap-4', removido && 'opacity-70')}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <IconChip tom={TOM_AVATAR[numero.estado.tom]} tamanho="md" className="mt-0.5">
            <Smartphone strokeWidth={1.75} className="size-5" aria-hidden />
          </IconChip>
          <div className="min-w-0">
            <p className="font-medium text-tinta">Número de WhatsApp</p>
            <p className="mt-0.5 text-xs text-tinta-2">Conectado em {dataHoraPtBR(numero.criado_em)}</p>
          </div>
        </div>
        <StatusNumeroBadge estado={numero.estado} />
      </div>

      <dl className="grid gap-2.5 border-t border-linha pt-4 text-sm">
        <div className="flex items-center justify-between gap-3">
          <dt className="flex-none text-tinta-2">ID do número</dt>
          <dd className="min-w-0 break-all text-right font-mono text-xs text-tinta">{numero.phone_number_id}</dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="flex-none text-tinta-2">Conta (WABA)</dt>
          <dd className="min-w-0 break-all text-right font-mono text-xs text-tinta">{numero.waba_id}</dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="flex-none text-tinta-2">Verificação</dt>
          <dd>
            {numero.verificado ? (
              <Badge tom="sucesso" className="gap-1">
                <ShieldCheck strokeWidth={1.75} className="size-3.5" aria-hidden />
                Verificado
              </Badge>
            ) : (
              <Badge tom="atencao">Pendente na Meta</Badge>
            )}
          </dd>
        </div>
      </dl>

      {numero.status === 'pausado' && numero.pausado_em && (
        <div className="flex flex-col gap-1 rounded-input border border-ambar/30 bg-ambar/10 px-3.5 py-3 text-sm" data-testid="pausa-detalhe">
          <p className="font-medium text-tinta">Motivo: {numero.pausado_motivo ?? 'não informado'}</p>
          <p className="text-xs text-tinta-2">
            Pausado por {numero.pausado_por ?? 'equipe da loja'} em {dataHoraPtBR(numero.pausado_em)}
          </p>
        </div>
      )}

      {!removido && (
        <div className="flex flex-col gap-2 border-t border-linha pt-4 sm:flex-row sm:flex-wrap">
          {numero.status === 'conectado' ? (
            <Button variante="secondary" className="w-full sm:w-auto" disabled={ocupado} onClick={onPausar}>
              <Pause strokeWidth={1.75} className="size-4" aria-hidden />
              Pausar
            </Button>
          ) : (
            <Button variante="secondary" className="w-full sm:w-auto" disabled={ocupado} onClick={onReativar}>
              <Play strokeWidth={1.75} className="size-4" aria-hidden />
              Reativar
            </Button>
          )}
          <Button variante="ghost" className="w-full sm:w-auto" disabled={ocupado} onClick={onReconectar}>
            <RotateCw strokeWidth={1.75} className="size-4" aria-hidden />
            Reconectar
          </Button>
          <Button
            variante="ghost"
            className="w-full text-barro-texto hover:bg-barro/10 sm:ml-auto sm:w-auto"
            disabled={ocupado}
            onClick={onRemover}
          >
            <Trash2 strokeWidth={1.75} className="size-4" aria-hidden />
            Remover
          </Button>
        </div>
      )}
    </Card>
  )
}
