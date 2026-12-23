// Estoque por item: para cada item do cardápio, liga o controle e fixa a contagem de unidades.
// Com o controle ligado, o sistema recusa o pedido que passa do saldo.
// Contagem vazia com o controle ligado = ilimitado. Nada é decidido no cliente: a api grava.
import { useState } from 'react'
import { Boxes } from 'lucide-react'
import { ApiError } from '@/shared/api_client'
import { Badge, Button, EmptyState, ErrorState, Input, Skeleton, Switch, cn } from '@/shared/ui'
import type { EstoqueItemDto } from '@/shared/contracts/_generated/estoque_itens'
import { useDefinirControleItem, useItensEstoque } from '../api'

export function ItensEstoque() {
  const itens = useItensEstoque()
  if (itens.isPending) return <Esqueleto />
  if (itens.isError) return <ErrorState aoTentarDeNovo={() => void itens.refetch()} />
  if (itens.data.length === 0) {
    return (
      <EmptyState
        icone={<Boxes className="size-7" aria-hidden />}
        titulo="Nenhum item no cardápio"
        descricao="Cadastre os itens no Cardápio para controlar quantas unidades restam."
      />
    )
  }
  return (
    <div className="grid gap-3">
      <p className="text-sm text-tinta-2">
        Ligue o controle para o item que acaba (bolo, torta, brownie). Com o controle ligado, cada venda baixa a contagem e o sistema não
        aceita pedido acima do saldo. Contagem vazia significa sem limite.
      </p>
      {itens.data.map((item) => (
        <LinhaItem key={item.id} item={item} />
      ))}
    </div>
  )
}

function LinhaItem({ item }: { item: EstoqueItemDto }) {
  const definir = useDefinirControleItem()
  const [texto, setTexto] = useState(item.quantidade_disponivel === null ? '' : String(item.quantidade_disponivel))
  const [erro, setErro] = useState<string | null>(null)
  const zerado = item.controla_estoque && item.quantidade_disponivel === 0

  function aoErro(e: Error) {
    setErro(e instanceof ApiError ? e.message : 'Não foi possível salvar.')
  }

  function alternar(ligado: boolean) {
    setErro(null)
    definir.mutate(
      { id: item.id, controla_estoque: ligado },
      {
        onSuccess: (r) => setTexto(r.quantidade_disponivel === null ? '' : String(r.quantidade_disponivel)),
        onError: aoErro,
      },
    )
  }

  function salvar() {
    setErro(null)
    const limpo = texto.trim()
    if (limpo !== '' && !/^\d+$/.test(limpo)) {
      setErro('Informe um número inteiro, sem vírgula.')
      return
    }
    definir.mutate(
      { id: item.id, controla_estoque: true, quantidade_disponivel: limpo === '' ? null : Number(limpo) },
      { onError: aoErro },
    )
  }

  return (
    <div
      className={cn(
        'flex flex-col gap-3 rounded-card border bg-cartao p-4 md:flex-row md:items-center md:justify-between md:gap-6',
        zerado ? 'border-ambar/50 bg-ambar-claro/30' : 'border-linha',
        !item.ativo && 'opacity-60',
      )}
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="truncate font-medium text-tinta">{item.nome}</h3>
          {zerado && <Badge tom="atencao">Acabou</Badge>}
          {!item.ativo && <Badge tom="neutro">Inativo</Badge>}
        </div>
        {erro && (
          <p role="alert" className="mt-1 text-sm text-barro-texto">
            {erro}
          </p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-3 md:justify-end">
        <Switch ligado={item.controla_estoque} onMudar={alternar} rotulo={`Controlar estoque de ${item.nome}`} carregando={definir.isPending} />
        {item.controla_estoque && (
          <>
            <Input
              aria-label={`Unidades em estoque de ${item.nome}`}
              inputMode="numeric"
              placeholder="Sem limite"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              className="w-28"
            />
            <Button variante="secondary" loading={definir.isPending} onClick={salvar} aria-label={`Salvar estoque de ${item.nome}`}>
              Salvar
            </Button>
          </>
        )}
      </div>
    </div>
  )
}

function Esqueleto() {
  return (
    <div aria-busy="true" aria-label="Carregando itens" className="grid gap-3">
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} className="h-16 w-full" />
      ))}
    </div>
  )
}
