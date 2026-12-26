// Saldo por cliente: busca o cliente (nome ou telefone, mostrado mascarado), mostra o saldo do livro
// e o extrato (acumulos e resgates). Somente leitura: acumular e resgatar sao do fluxo de pedidos.
import { useEffect, useState } from 'react'
import { Wallet } from 'lucide-react'
import { formatarDataHora, brl, rotuloCliente, telefoneDoCliente } from '@/shared/format'
import { Badge, Button, Card, EmptyState, ErrorState, Skeleton, CampoBusca, CartaoClicavel, Avatar, IconChip } from '@/shared/ui'
import { useBuscaCliente, useMovimentos, useSaldo, type ClienteBusca, type Movimento, type Saldo } from '../api'

function useDebounce(valor: string, ms = 300): string {
  const [adiado, setAdiado] = useState(valor)
  useEffect(() => {
    const t = window.setTimeout(() => setAdiado(valor), ms)
    return () => window.clearTimeout(t)
  }, [valor, ms])
  return adiado
}

const unidade = (modo: Saldo['modo'], valor: number) => {
  if (modo === 'cashback') return brl(valor)
  const nome = modo === 'carimbo' ? ['carimbo', 'carimbos'] : ['ponto', 'pontos']
  return `${valor} ${valor === 1 ? nome[0] : nome[1]}`
}

export function SaldoCliente() {
  const [busca, setBusca] = useState('')
  const termo = useDebounce(busca)
  const [cliente, setCliente] = useState<ClienteBusca | null>(null)
  const resultado = useBuscaCliente(termo)

  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <CampoBusca rotulo="Buscar cliente" placeholder="Buscar cliente por nome ou telefone" valor={busca} aoMudar={setBusca} />

      {termo.trim().length >= 2 && !cliente && (
        <>
          {resultado.isPending && <Skeleton className="h-14 w-full" />}
          {resultado.isError && <ErrorState aoTentarDeNovo={() => void resultado.refetch()} />}
          {resultado.isSuccess && resultado.data.itens.length === 0 && (
            <p className="text-sm text-tinta-2">Nenhum cliente encontrado.</p>
          )}
          {resultado.isSuccess && resultado.data.itens.length > 0 && (
            <ul className="flex flex-col gap-2" aria-label="Resultados da busca">
              {resultado.data.itens.map((c) => (
                <li key={c.id}>
                  <CartaoClicavel denso onClick={() => setCliente(c)} className="justify-between">
                    <span className="font-medium text-tinta">{rotuloCliente(c.nome)}</span>
                    <span className="tabular text-tinta-2">{telefoneDoCliente(c, 'Sem telefone')}</span>
                  </CartaoClicavel>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {cliente ? (
        <PainelSaldo
          cliente={cliente}
          aoTrocar={() => {
            setCliente(null)
            setBusca('')
          }}
        />
      ) : (
        termo.trim().length < 2 && (
          <EmptyState titulo="Escolha um cliente" descricao="Digite ao menos 2 letras do nome ou parte do telefone para ver o saldo e o extrato." />
        )
      )}
    </div>
  )
}

function PainelSaldo({ cliente, aoTrocar }: { cliente: ClienteBusca; aoTrocar: () => void }) {
  const saldo = useSaldo(cliente.id)
  const extrato = useMovimentos(cliente.id)
  const movimentos = extrato.data?.pages.flatMap((p) => p.itens) ?? []

  return (
    <div className="flex flex-col gap-4">
      <Card className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar nome={cliente.nome} className="size-10" />
          <div className="min-w-0">
            <p className="truncate font-display text-lg font-semibold text-tinta">{rotuloCliente(cliente.nome)}</p>
            <p className="tabular text-sm text-tinta-2">{telefoneDoCliente(cliente, 'Sem telefone')}</p>
          </div>
        </div>
        <Button variante="secondary" onClick={aoTrocar}>
          Trocar cliente
        </Button>
      </Card>

      {saldo.isPending && <Skeleton className="h-24 w-full" />}
      {saldo.isError && <ErrorState aoTentarDeNovo={() => void saldo.refetch()} />}
      {saldo.isSuccess && (
        <Card className="flex items-center gap-4">
          <IconChip className="size-11">
            <Wallet strokeWidth={1.75} className="size-5" aria-hidden />
          </IconChip>
          <div className="min-w-0">
            <p className="text-sm text-tinta-2">Saldo atual</p>
            <p className="font-display text-3xl font-semibold tabular-nums text-salvia">
              {unidade(saldo.data.modo, saldo.data.saldo)}
            </p>
            {saldo.data.modo !== 'cashback' && (
              <p className="text-xs text-tinta-2">Vale {brl(saldo.data.saldo_centavos)} no resgate.</p>
            )}
          </div>
        </Card>
      )}

      <section>
        <h3 className="mb-2 text-sm font-medium text-tinta">Extrato</h3>
        {extrato.isPending && <Skeleton className="h-20 w-full" />}
        {extrato.isError && <ErrorState aoTentarDeNovo={() => void extrato.refetch()} />}
        {extrato.isSuccess && movimentos.length === 0 && (
          <p className="text-sm text-tinta-2">Sem movimentos ainda. O saldo nasce quando um pedido entregue acumula.</p>
        )}
        {movimentos.length > 0 && saldo.data && (
          <ul className="flex flex-col gap-1.5">
            {movimentos.map((m) => (
              <LinhaMovimento key={m.id} m={m} modo={saldo.data.modo} />
            ))}
          </ul>
        )}
        {extrato.hasNextPage && (
          <div className="mt-3 flex justify-center">
            <Button variante="secondary" loading={extrato.isFetchingNextPage} onClick={() => void extrato.fetchNextPage()}>
              Ver mais
            </Button>
          </div>
        )}
      </section>
    </div>
  )
}

function LinhaMovimento({ m, modo }: { m: Movimento; modo: Saldo['modo'] }) {
  const ganho = m.tipo === 'acumulo'
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 rounded-input border border-linha bg-cartao px-3 py-2 text-sm">
      <div className="flex min-w-0 items-center gap-2">
        <Badge tom={ganho ? 'sucesso' : 'atencao'}>{ganho ? 'Acúmulo' : 'Resgate'}</Badge>
        <span className="text-tinta">Pedido #{m.pedido_codigo}</span>
        <span className="text-xs tabular-nums text-tinta-2">{formatarDataHora(m.criado_em)}</span>
      </div>
      <div className="text-right">
        <span className={`font-medium tabular-nums ${ganho ? 'text-folha-texto' : 'text-ambar-texto'}`}>
          {ganho ? '+' : '-'}
          {unidade(modo, m.valor)}
        </span>
        <span className="ml-2 text-xs tabular-nums text-tinta-2">saldo {unidade(modo, m.saldo_apos)}</span>
      </div>
    </li>
  )
}
