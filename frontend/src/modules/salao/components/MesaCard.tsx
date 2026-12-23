// Cartao de uma mesa na grade (mapa do salao): faixa lateral e badge dao o estado
// (livre/ocupada/inativa) num relance; ocupada ganha um leve tom ambar. Quando ocupada,
// mostra o total da comanda aberta. Acao primaria (largura total) muda com o estado:
// livre -> abrir comanda; ocupada -> ver comanda. O lapis (44px) edita o cadastro.
import { Pencil, Users } from 'lucide-react'
import { Badge, BotaoIcone, Button, Card, cn } from '@/shared/ui'
import { formatarCentavos } from '@/shared/format'
import type { MesaSaida } from '@/shared/contracts/_generated/salao'
import { ACENTO_ESTADO, ROTULO_ESTADO, TOM_ESTADO, estadoDaMesa, rotuloCapacidade } from '../estados'

interface Props {
  mesa: MesaSaida
  /** Esta mesa esta com a comanda selecionada (painel aberto ao lado). */
  selecionada: boolean
  /** Abrindo comanda nesta mesa agora (mutation em voo). */
  abrindo: boolean
  aoAbrirComanda: (mesa: MesaSaida) => void
  aoVerComanda: (comandaId: string) => void
  aoEditar: (mesa: MesaSaida) => void
}

export function MesaCard({ mesa, selecionada, abrindo, aoAbrirComanda, aoVerComanda, aoEditar }: Props) {
  const estado = estadoDaMesa(mesa)
  const lugares = rotuloCapacidade(mesa.capacidade)
  const total = mesa.comanda_aberta_total_centavos
  const ocupada = estado === 'ocupada'
  const inativa = estado === 'inativa'

  return (
    <Card
      className={cn(
        'flex flex-col gap-3 border-l-4 p-4 transition-colors',
        ACENTO_ESTADO[estado],
        ocupada && 'bg-ambar-claro/30',
        inativa && 'bg-papel',
        selecionada && 'ring-2 ring-salvia',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate font-display text-lg font-semibold text-tinta">{mesa.nome}</h3>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
            <Badge tom={TOM_ESTADO[estado]}>{ROTULO_ESTADO[estado]}</Badge>
            {lugares && (
              <span className="inline-flex items-center gap-1 text-xs text-tinta-2">
                <Users strokeWidth={1.75} className="size-3.5" aria-hidden />
                <span className="tabular-nums">{lugares}</span>
              </span>
            )}
          </div>
        </div>

        <BotaoIcone rotulo={`Editar mesa ${mesa.nome}`} onClick={() => aoEditar(mesa)}>
          <Pencil strokeWidth={1.75} className="size-4" aria-hidden />
        </BotaoIcone>
      </div>

      {ocupada && total != null && (
        <p className="text-sm text-tinta-2">
          Total da comanda{' '}
          <span className="font-semibold whitespace-nowrap tabular-nums text-tinta">{formatarCentavos(total)}</span>
        </p>
      )}

      <div className="mt-auto">
        {ocupada && mesa.comanda_aberta_id ? (
          <Button variante="secondary" className="w-full px-4" onClick={() => aoVerComanda(mesa.comanda_aberta_id as string)}>
            {selecionada ? 'Comanda aberta' : 'Ver comanda'}
          </Button>
        ) : estado === 'livre' ? (
          <Button className="w-full px-4" loading={abrindo} onClick={() => aoAbrirComanda(mesa)}>
            {abrindo ? 'Abrindo...' : 'Abrir comanda'}
          </Button>
        ) : (
          <span className="block py-2.5 text-center text-sm text-tinta-2">Mesa desativada</span>
        )}
      </div>
    </Card>
  )
}
