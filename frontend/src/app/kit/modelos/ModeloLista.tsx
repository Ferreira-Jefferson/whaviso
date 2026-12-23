// Modelo de tela: lista com busca. Base real: modules/clientes/pages/Clientes.tsx.
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Plus, Users } from 'lucide-react'
import { Badge, Button, EmptyState, ErrorState, Input, MoneyText, Pagina, Skeleton, TableResponsive, type ColunaTabela } from '@/shared/ui'

interface Item {
  id: string
  nome: string
  total_centavos: number
  ativo: boolean
}

// Constante fora do componente. A tabela vira cartões quando o bloco fica estreito.
const COLUNAS: ReadonlyArray<ColunaTabela<Item>> = [
  { chave: 'nome', titulo: 'Nome', principal: true, render: (i) => i.nome },
  { chave: 'total', titulo: 'Total', alinhar: 'direita', render: (i) => <MoneyText centavos={i.total_centavos} /> },
  { chave: 'situacao', titulo: 'Situação', render: (i) => <Badge tom={i.ativo ? 'sucesso' : 'neutro'}>{i.ativo ? 'Ativo' : 'Arquivado'}</Badge> },
]

// No módulo real, fica em modules/<mod>/api.ts e usa apiClient com o schema Zod.
async function buscar(): Promise<Item[]> {
  return [
    { id: '1', nome: 'Distribuidora Sol', total_centavos: 45900, ativo: true },
    { id: '2', nome: 'Açougue do Bairro', total_centavos: 12050, ativo: false },
  ]
}

export function ModeloLista() {
  const [busca, setBusca] = useState('')
  const lista = useQuery({ queryKey: ['kit', 'lista'], queryFn: buscar })
  const itens = (lista.data ?? []).filter((i) => i.nome.toLowerCase().includes(busca.trim().toLowerCase()))

  return (
    <Pagina
      titulo="Fornecedores"
      descricao="De quem a loja compra."
      classNameAcoes="w-full flex-wrap sm:w-auto"
      acoes={
        <>
          <Input type="search" aria-label="Buscar fornecedor" placeholder="Buscar por nome" value={busca} onChange={(e) => setBusca(e.target.value)} className="min-w-0 flex-1 sm:w-64" />
          <Button>
            <Plus className="size-4" aria-hidden /> Novo
          </Button>
        </>
      }
    >
      {lista.isPending && (
        <div aria-busy="true" aria-label="Carregando fornecedores" className="flex flex-col gap-3">
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
        </div>
      )}
      {lista.isError && <ErrorState aoTentarDeNovo={() => void lista.refetch()} />}
      {lista.isSuccess && itens.length === 0 && (
        <EmptyState
          icone={<Users className="size-7" aria-hidden />}
          titulo={busca ? 'Nenhum fornecedor encontrado' : 'Ainda sem fornecedores'}
          descricao={busca ? 'Tente outro nome.' : 'Cadastre o primeiro em "Novo".'}
        />
      )}
      {itens.length > 0 && <TableResponsive legenda="Lista de fornecedores" colunas={COLUNAS} linhas={itens} chaveLinha={(i) => i.id} />}
    </Pagina>
  )
}
