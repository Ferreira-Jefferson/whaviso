// Equipe da loja: pessoas que trabalham a favor dela (nao so CLT: motoboy, churrasqueiro de
// fim de semana). Duas abas: "Equipe" (lista + cadastro + escala) e "Cargos" (funcoes).
// PII: o telefone da pessoa aparece so MASCARADO na lista (o backend ja mascara).
import { useState } from 'react'
import { Plus, Users } from 'lucide-react'
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  SegmentedControl,
  Skeleton,
  TableResponsive,
  Tabs,
  type ColunaTabela,
  type TabItem,
  Pagina,
  Avatar,
} from '@/shared/ui'
import { useTituloComLoja } from '@/shared/tenant'
import { TrazerDeLoja } from '@/shared/trazer_de_loja'
import { usePessoas, type Pessoa } from '../api'
import { PessoaDialog } from '../components/PessoaDialog'
import { PainelCargos } from '../components/PainelCargos'

export default function Pessoas() {
  const [aba, setAba] = useState('equipe')
  const titulo = useTituloComLoja('Pessoas')

  const abas: ReadonlyArray<TabItem> = [
    { id: 'equipe', rotulo: 'Equipe', conteudo: <PainelEquipe /> },
    { id: 'cargos', rotulo: 'Cargos', conteudo: <PainelCargos /> },
  ]

  return (
    <Pagina
      titulo={titulo}
      descricao="Quem trabalha a favor da sua loja."
    >
      <Tabs itens={abas} ativa={aba} aoMudar={setAba} ariaLabel="Seções de pessoas" />
    </Pagina>
  )
}

const COLUNAS: ReadonlyArray<ColunaTabela<Pessoa>> = [
  {
    chave: 'nome',
    titulo: 'Pessoa',
    principal: true,
    render: (p) => (
      <span className="flex items-center gap-3">
        <Avatar nome={p.nome} inativo={!p.ativo} />
        <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 font-medium">
          <span className="truncate">{p.nome}</span>
          {!p.ativo && <Badge tom="neutro">Arquivada</Badge>}
        </span>
      </span>
    ),
  },
  {
    chave: 'cargo',
    titulo: 'Cargo',
    render: (p) => <span className="text-tinta-2">{p.cargo_nome}</span>,
  },
  {
    chave: 'telefone',
    titulo: 'Telefone',
    render: (p) => (
      <span className="tabular text-tinta-2">
        {p.telefone_mascarado ?? 'Não informado'}
      </span>
    ),
  },
]

function PainelEquipe() {
  const [incluirInativos, setIncluirInativos] = useState(false)
  const [editandoId, setEditandoId] = useState<string | null>(null)
  const [criando, setCriando] = useState(false)

  const lista = usePessoas(incluirInativos)
  const itens = lista.data?.itens ?? []
  const vazio = lista.isSuccess && itens.length === 0

  const fechar = () => {
    setEditandoId(null)
    setCriando(false)
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl
          ariaLabel="Filtrar por situação"
          value={incluirInativos ? 'todas' : 'ativas'}
          onChange={(v) => setIncluirInativos(v === 'todas')}
          options={[
            { value: 'ativas', label: 'Ativas' },
            { value: 'todas', label: 'Todas' },
          ]}
        />
        <div className="flex flex-wrap gap-2 max-sm:w-full">
          <TrazerDeLoja areas={['pessoas', 'motoboys']} className="max-sm:w-full" />
          <Button onClick={() => setCriando(true)} className="max-sm:w-full">
            <Plus className="size-4" aria-hidden />
            Nova pessoa
          </Button>
        </div>
      </div>

      {lista.isSuccess && itens.length > 0 && (
        <p className="text-sm text-tinta-2" aria-live="polite">
          {itens.length === 1 ? '1 pessoa' : `${itens.length} pessoas`}
        </p>
      )}

      {lista.isPending && (
        <div aria-busy="true" aria-label="Carregando equipe" className="flex flex-col gap-3">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      )}
      {lista.isError && <ErrorState aoTentarDeNovo={() => void lista.refetch()} />}

      {vazio && (
        <EmptyState
          icone={<Users className="size-7" aria-hidden />}
          titulo={incluirInativos ? 'Nenhuma pessoa cadastrada' : 'Ainda sem pessoas ativas'}
          descricao="Cadastre quem trabalha na sua loja para montar as escalas."
          acao={
            <Button onClick={() => setCriando(true)}>
              <Plus className="size-4" aria-hidden />
              Nova pessoa
            </Button>
          }
        />
      )}

      {lista.isSuccess && itens.length > 0 && (
        <TableResponsive
          colunas={COLUNAS}
          linhas={itens}
          chaveLinha={(p) => p.id}
          onRowClick={(p) => setEditandoId(p.id)}
          legenda="Lista da equipe"
        />
      )}

      <PessoaDialog aberto={criando || editandoId != null} pessoaId={editandoId} aoFechar={fechar} />
    </div>
  )
}
