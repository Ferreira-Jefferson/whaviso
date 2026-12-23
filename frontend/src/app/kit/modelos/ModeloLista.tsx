// Modelo de tela: lista com busca, ações por linha e apagar. Base real: modules/clientes/pages/Clientes.tsx.
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus, Trash2, Users } from 'lucide-react'
import { Badge, BotaoIcone, Button, CampoBusca, ConfirmDialog, EmptyState, ErrorState, MoneyText, Pagina, Skeleton, TableResponsive, useToast, type ColunaTabela } from '@/shared/ui'

interface Item {
  id: string
  nome: string
  total_centavos: number
  ativo: boolean
}

// Colunas sem ação ficam fora do componente. A tabela vira cartões quando o bloco fica estreito.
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
  const [apagando, setApagando] = useState<Item | null>(null)
  const cliente = useQueryClient()
  const { mostrarToast } = useToast()
  const apagar = useMutation({
    mutationFn: async (id: string) => void id, // no módulo real: apiClient.del(...)
    onSuccess: async () => {
      setApagando(null) // o ConfirmDialog não fecha sozinho
      mostrarToast('Fornecedor apagado.')
      await cliente.invalidateQueries({ queryKey: ['kit', 'lista'] })
    },
    onError: () => mostrarToast('Não foi possível apagar.', { tom: 'erro' }),
  })
  // Ações: última coluna, só com BotaoIcone. O rótulo diz de qual item é.
  const colunas: ReadonlyArray<ColunaTabela<Item>> = [
    ...COLUNAS,
    {
      chave: 'acoes',
      titulo: 'Ações',
      alinhar: 'direita',
      ocultarRotuloMobile: true,
      render: (i) => (
        <span className="flex justify-end gap-1">
          <BotaoIcone rotulo={`Editar ${i.nome}`}>
            <Pencil className="size-4" aria-hidden />
          </BotaoIcone>
          <BotaoIcone variante="perigo" rotulo={`Apagar ${i.nome}`} onClick={() => setApagando(i)}>
            <Trash2 className="size-4" aria-hidden />
          </BotaoIcone>
        </span>
      ),
    },
  ]

  return (
    <Pagina
      titulo="Fornecedores"
      descricao="De quem a loja compra."
      classNameAcoes="w-full flex-wrap sm:w-auto"
      acoes={
        <>
          <CampoBusca rotulo="Buscar fornecedor" placeholder="Buscar por nome" valor={busca} aoMudar={setBusca} className="min-w-0 flex-1 sm:w-64" />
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
      {itens.length > 0 && <TableResponsive legenda="Lista de fornecedores" colunas={colunas} linhas={itens} chaveLinha={(i) => i.id} />}
      <ConfirmDialog
        aberto={apagando !== null}
        titulo={`Apagar ${apagando?.nome ?? ''}?`}
        textoConfirmar="Apagar"
        variante="destructive"
        carregando={apagar.isPending}
        onConfirmar={() => apagando && apagar.mutate(apagando.id)}
        onCancelar={() => setApagando(null)}
      >
        Esta ação não volta.
      </ConfirmDialog>
    </Pagina>
  )
}
