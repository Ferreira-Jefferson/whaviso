// Fiado: quem deve (agrupado por cliente), dar baixa na forma escolhida e marcar um pedido como fiado.
// Só apresentação: as regras (pago, já fiado, status) são do servidor; o erro dele aparece no diálogo.
import { useMemo, useState } from 'react'
import { HandCoins } from 'lucide-react'
import { Button, Card, Dialog, MoneyText, Select, Skeleton, useToast } from '@/shared/ui'
import { ApiError } from '@/shared/api_client'
import { dataHoraPtBR, formatarCentavos } from '@/shared/format'
import type { FiadoItem, FormaPagamento } from '@/shared/contracts/_generated/caixa'
import { useBaixaFiado, useFiado, useFiadoCandidatos, useMarcarFiado } from '../api'
import { FORMAS_PAGAMENTO, ROTULO_FORMA } from '../estados'

const OPCOES_FORMA = FORMAS_PAGAMENTO.map((f) => ({ value: f, label: ROTULO_FORMA[f] }))

interface Grupo {
  chave: string
  nome: string
  total: number
  itens: FiadoItem[]
}

/** Agrupa as dívidas por cliente (sem cliente cai em "Sem cliente"). */
function agrupar(itens: FiadoItem[]): Grupo[] {
  const mapa = new Map<string, Grupo>()
  for (const it of itens) {
    const chave = it.cliente_id ?? 'sem-cliente'
    const g = mapa.get(chave) ?? { chave, nome: it.cliente_nome ?? 'Sem cliente', total: 0, itens: [] }
    g.total += it.total_centavos
    g.itens.push(it)
    mapa.set(chave, g)
  }
  return [...mapa.values()].sort((a, b) => b.total - a.total)
}

function mensagemErro(e: unknown, fallback: string): string {
  return e instanceof ApiError ? e.message : fallback
}

export function FiadoSecao() {
  const fiado = useFiado()
  const baixa = useBaixaFiado()
  const { mostrarToast } = useToast()
  const [alvo, setAlvo] = useState<FiadoItem | null>(null)
  const [forma, setForma] = useState<FormaPagamento>('dinheiro')
  const [erro, setErro] = useState<string | null>(null)
  const [marcando, setMarcando] = useState(false)

  const grupos = useMemo(() => agrupar(fiado.data?.itens ?? []), [fiado.data])

  function confirmarBaixa() {
    if (!alvo) return
    setErro(null)
    baixa.mutate(
      { pedidoId: alvo.pedido_id, forma },
      {
        onSuccess: () => {
          setAlvo(null)
          mostrarToast('Baixa registrada. O valor entrou no caixa do dia.')
        },
        onError: (e) => setErro(mensagemErro(e, 'Não foi possível dar baixa no fiado.')),
      },
    )
  }

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <HandCoins className="size-4 text-tinta-2" strokeWidth={1.75} aria-hidden />
        <h3 className="font-display text-base font-semibold text-tinta">Fiado: quem deve</h3>
        {fiado.data && (
          <span className="text-sm text-tinta-2">Total em aberto: {formatarCentavos(fiado.data.total_centavos)}</span>
        )}
        <Button variante="secondary" className="sm:ml-auto" onClick={() => setMarcando(true)}>
          Marcar pedido como fiado
        </Button>
      </div>

      {fiado.isPending && <Skeleton className="h-16 w-full" />}
      {fiado.isError && (
        <p className="text-sm text-barro">
          Não foi possível carregar o fiado.{' '}
          <button type="button" className="underline" onClick={() => void fiado.refetch()}>
            Tentar de novo
          </button>
        </p>
      )}
      {fiado.isSuccess && grupos.length === 0 && (
        <p className="text-sm text-tinta-2">Ninguém deve nada agora. Pedidos marcados como fiado aparecem aqui.</p>
      )}

      {grupos.map((g) => (
        <div key={g.chave} className="rounded-input border border-linha bg-papel-2 px-3 py-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-tinta">{g.nome}</span>
            <MoneyText centavos={g.total} className="text-sm font-semibold text-barro" />
          </div>
          <ul className="mt-1 flex flex-col divide-y divide-linha">
            {g.itens.map((it) => (
              <li key={it.pedido_id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="text-sm text-tinta-2">
                  Pedido {it.codigo}, fiado em {dataHoraPtBR(it.fiado_em)}
                </span>
                <span className="flex items-center gap-2">
                  <MoneyText centavos={it.total_centavos} className="text-sm text-tinta" />
                  <Button
                    variante="secondary"
                    onClick={() => {
                      setErro(null)
                      setForma('dinheiro')
                      setAlvo(it)
                    }}
                  >
                    Dar baixa
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}

      <Dialog
        aberto={alvo !== null}
        onFechar={() => setAlvo(null)}
        titulo="Dar baixa no fiado"
        acoes={
          <>
            <Button variante="secondary" onClick={() => setAlvo(null)}>
              Cancelar
            </Button>
            <Button variante="primary" onClick={confirmarBaixa} disabled={baixa.isPending}>
              Confirmar baixa
            </Button>
          </>
        }
      >
        {alvo && (
          <div className="grid gap-3">
            <p className="text-sm text-tinta-2">
              {alvo.cliente_nome ?? 'Cliente'} pagou o pedido {alvo.codigo}, de {formatarCentavos(alvo.total_centavos)}.
              Escolha a forma de pagamento.
            </p>
            <Select value={forma} onChange={setForma} options={OPCOES_FORMA} ariaLabel="Forma de pagamento da baixa" />
            {erro && <p role="alert" className="text-sm text-barro">{erro}</p>}
          </div>
        )}
      </Dialog>

      {marcando && <MarcarFiadoDialog onFechar={() => setMarcando(false)} />}
    </Card>
  )
}

function MarcarFiadoDialog({ onFechar }: { onFechar: () => void }) {
  const candidatos = useFiadoCandidatos(true)
  const marcar = useMarcarFiado()
  const { mostrarToast } = useToast()
  const [erro, setErro] = useState<string | null>(null)

  function marcarPedido(pedidoId: string) {
    setErro(null)
    marcar.mutate(
      { pedidoId },
      {
        onSuccess: () => {
          mostrarToast('Pedido marcado como fiado.')
          onFechar()
        },
        onError: (e) => setErro(mensagemErro(e, 'Não foi possível marcar como fiado.')),
      },
    )
  }

  const itens = candidatos.data?.itens ?? []
  return (
    <Dialog aberto onFechar={onFechar} titulo="Marcar pedido como fiado">
      <div className="grid gap-2">
        <p className="text-sm text-tinta-2">
          Escolha o pedido que o cliente vai pagar depois. Ele sai do recebido do dia e entra na lista de quem deve.
        </p>
        {candidatos.isPending && <Skeleton className="h-16 w-full" />}
        {candidatos.isSuccess && itens.length === 0 && (
          <p className="text-sm text-tinta-2">Nenhum pedido recente pode virar fiado.</p>
        )}
        <ul className="flex max-h-72 flex-col divide-y divide-linha overflow-y-auto">
          {itens.map((c) => (
            <li key={c.pedido_id} className="flex items-center justify-between gap-2 py-2">
              <span className="text-sm text-tinta">
                {c.codigo}
                <span className="text-tinta-2">
                  {' '}
                  {c.cliente_nome ?? 'Sem cliente'}, {formatarCentavos(c.total_centavos)}
                </span>
              </span>
              <Button variante="secondary" disabled={marcar.isPending} onClick={() => marcarPedido(c.pedido_id)}>
                Marcar
              </Button>
            </li>
          ))}
        </ul>
        {erro && <p role="alert" className="text-sm text-barro">{erro}</p>}
      </div>
    </Dialog>
  )
}
