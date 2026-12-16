// Célula "Pedidos" da lista de clientes. Cliente cadastrado à mão e ainda sem pedido (por
// exemplo, a encomenda foi recusada por falta de antecedência) mostra "Sem pedido", não um 0 solto.
export function CelulaPedidos({ total }: { total: number }) {
  if (total === 0) return <span className="text-tinta-2">Sem pedido</span>
  return <span className="tabular-nums">{total}</span>
}
