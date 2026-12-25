// Gerencia do cardapio da loja ativa: arvore categorias -> itens (aba Cardapio) e a biblioteca de
// grupos de opcoes (aba Grupos). CRUD por dialog, disponibilidade por interruptor na lista.
// Dados pela api REST (raiz de cache ['cardapio']); nada e decidido no cliente. Rota /cardapio.
import { useCallback, useState } from 'react'
import { FileUp, Plus, UtensilsCrossed, SlidersHorizontal } from 'lucide-react'
import { ApiError } from '@/shared/api_client'
import { usePodeNaLojaAtiva, useTenant, useTituloComLoja } from '@/shared/tenant'
import { TrazerDeLoja } from '@/shared/trazer_de_loja'
import { Button, EmptyState, ErrorState, SegmentedControl, Skeleton, useToast, Pagina, Card } from '@/shared/ui'
import type {
  CategoriaResolvida,
  GrupoSaida,
  ItemResolvido,
  OpcaoSaida,
} from '@/shared/contracts/_generated/cardapio'
import {
  useCardapio,
  useDisponibilidadeItem,
  useDisponibilidadeOpcao,
  useGrupos,
} from '../api'
import { ImportarCardapioDialog } from '../components/ImportarCardapioDialog'
import { CategoriaCard } from '../components/CategoriaCard'
import { GrupoCard } from '../components/GrupoCard'
import { CategoriaDialog } from '../components/CategoriaDialog'
import { CopiarItensDialog } from '../components/CopiarItensDialog'
import { ItemDialog } from '../components/ItemDialog'
import { GrupoDialog } from '../components/GrupoDialog'
import { OpcaoDialog } from '../components/OpcaoDialog'
import { DesligarItemDialog, type ModoDesligar } from '../components/DesligarItemDialog'

type Aba = 'cardapio' | 'grupos'

const ABAS = [
  { value: 'cardapio', label: 'Cardápio' },
  { value: 'grupos', label: 'Grupos de opções' },
] as const

export default function Cardapio() {
  const [aba, setAba] = useState<Aba>('cardapio')
  const { mostrarToast } = useToast()
  // A api nega a edição sem `cardapio:gerir` (403); o botão some junto. Ligar/desligar é outra permissão.
  const podeEditar = usePodeNaLojaAtiva('cardapio:gerir')

  const arvore = useCardapio()
  const grupos = useGrupos()
  const dispItem = useDisponibilidadeItem()
  const dispOpcao = useDisponibilidadeOpcao()

  // Estado dos dialogs. `aberto` separado do payload: o payload sobrevive a animacao de fechar.
  const [dlgCategoria, setDlgCategoria] = useState<{ aberto: boolean; categoria: CategoriaResolvida | null }>({ aberto: false, categoria: null })
  const [dlgItem, setDlgItem] = useState<{ aberto: boolean; item: ItemResolvido | null; categoriaId: string }>({ aberto: false, item: null, categoriaId: '' })
  const [dlgGrupo, setDlgGrupo] = useState<{ aberto: boolean; grupo: GrupoSaida | null }>({ aberto: false, grupo: null })
  const [dlgOpcao, setDlgOpcao] = useState<{ aberto: boolean; opcao: OpcaoSaida | null; grupoId: string }>({ aberto: false, opcao: null, grupoId: '' })
  const [importarAberto, setImportarAberto] = useState(false)
  const [itemADesligar, setItemADesligar] = useState<ItemResolvido | null>(null)
  const [dlgCopiar, setDlgCopiar] = useState<{ aberto: boolean; itemIds: string[]; rotulo: string }>({ aberto: false, itemIds: [], rotulo: '' })
  const { lojas } = useTenant()
  const titulo = useTituloComLoja('Cardápio')
  const temOutraLoja = lojas.length > 1

  const categorias = arvore.data?.categorias ?? []
  const listaCategorias = categorias.map((c) => ({ id: c.id, nome: c.nome, grupos: c.grupos.map((g) => g.grupo_id) }))
  const gruposEmUso = new Set([
    ...categorias.flatMap((c) => c.grupos.map((g) => g.grupo_id)),
    ...categorias.flatMap((c) => c.itens.flatMap((i) => i.grupos.map((g) => g.id))),
  ])
  const ocupadoItemId = dispItem.isPending ? (dispItem.variables?.id ?? null) : null
  const ocupadoOpcaoId = dispOpcao.isPending ? (dispOpcao.variables?.id ?? null) : null

  const mudarItem = useCallback(
    (id: string, body: { ativo: boolean; esgotado_hoje?: boolean }) => {
      dispItem.mutate(
        { id, body },
        {
          onSuccess: () => setItemADesligar(null),
          onError: (e) => mostrarToast(e instanceof ApiError ? e.message : 'Não foi possível mudar o item.', { tom: 'erro' }),
        },
      )
    },
    [dispItem, mostrarToast],
  )

  // Desligar pergunta até quando ("Acabou hoje" é o padrão); ligar limpa também o esgotado do dia.
  const aoAlternarItem = useCallback(
    (item: ItemResolvido, ligado: boolean) => {
      if (ligado) mudarItem(item.id, { ativo: true, esgotado_hoje: false })
      else setItemADesligar(item)
    },
    [mudarItem],
  )

  const aoEscolherDesligar = (modo: ModoDesligar) => {
    if (!itemADesligar) return
    mudarItem(itemADesligar.id, modo === 'hoje' ? { ativo: true, esgotado_hoje: true } : { ativo: false })
  }

  const aoAlternarOpcao = useCallback(
    (opcao: OpcaoSaida, ligado: boolean) => {
      dispOpcao.mutate(
        { id: opcao.id, body: { ativo: ligado } },
        { onError: (e) => mostrarToast(e instanceof ApiError ? e.message : 'Não foi possível mudar a opção.', { tom: 'erro' }) },
      )
    },
    [dispOpcao, mostrarToast],
  )

  return (
    <Pagina
      titulo={titulo}
      descricao="Categorias, itens e grupos de opções. Ligue e desligue o que está disponível na hora."
      acoes={
        !podeEditar ? null : aba === 'cardapio' ? (
          <div className="flex flex-wrap gap-2 max-md:w-full">
            <TrazerDeLoja areas={['cardapio']} className="max-md:w-full" />
            <Button data-guia="cardapio.importar" variante="secondary" onClick={() => setImportarAberto(true)} className="max-md:flex-1">
              <FileUp strokeWidth={1.75} className="size-4" aria-hidden />
              Importar
            </Button>
            <Button data-guia="cardapio.categoria-nova" onClick={() => setDlgCategoria({ aberto: true, categoria: null })} className="max-md:flex-1">
              <Plus strokeWidth={1.75} className="size-4" aria-hidden />
              Nova categoria
            </Button>
          </div>
        ) : (
          <Button data-guia="cardapio.grupo-novo" onClick={() => setDlgGrupo({ aberto: true, grupo: null })} className="max-md:w-full">
            <Plus strokeWidth={1.75} className="size-4" aria-hidden />
            Novo grupo
          </Button>
        )
      }
      classNameAcoes="max-md:w-full"
      classNameCabecalho="mb-0"
    >
      <div data-guia="cardapio.abas" className="mb-4 mt-3.5 w-fit max-w-full">
        <SegmentedControl ariaLabel="Seção do cardápio" value={aba} onChange={setAba} options={ABAS} />
      </div>

      {aba === 'cardapio' ? (
        <>
          {arvore.isPending && <Esqueleto />}
          {arvore.isError && <ErrorState aoTentarDeNovo={() => void arvore.refetch()} />}
          {arvore.isSuccess && categorias.length === 0 && (
            <EmptyState
              icone={<UtensilsCrossed className="size-7" aria-hidden />}
              titulo="Seu cardápio está vazio"
              descricao="Crie a primeira categoria (ex.: Pizzas, Bebidas) e comece a adicionar itens."
              acao={
                !podeEditar ? undefined : <Button data-guia="cardapio.categoria-nova" onClick={() => setDlgCategoria({ aberto: true, categoria: null })}>
                  <Plus strokeWidth={1.75} className="size-4" aria-hidden />
                  Nova categoria
                </Button>
              }
            />
          )}
          {arvore.isSuccess && categorias.length > 0 && (
            <div className="grid gap-4">
              {categorias.map((categoria) => (
                <CategoriaCard
                  key={categoria.id}
                  categoria={categoria}
                  ocupadoItemId={ocupadoItemId}
                  podeEditar={podeEditar}
                  aoEditarCategoria={(c) => setDlgCategoria({ aberto: true, categoria: c })}
                  aoNovoItem={(categoriaId) => setDlgItem({ aberto: true, item: null, categoriaId })}
                  aoEditarItem={(item) => setDlgItem({ aberto: true, item, categoriaId: item.categoria_id })}
                  aoAlternarItem={aoAlternarItem}
                  aoCopiar={temOutraLoja ? (itemIds, rotulo) => setDlgCopiar({ aberto: true, itemIds, rotulo }) : undefined}
                />
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          {grupos.isPending && <Esqueleto />}
          {grupos.isError && <ErrorState aoTentarDeNovo={() => void grupos.refetch()} />}
          {grupos.isSuccess && grupos.data.length === 0 && (
            <EmptyState
              icone={<SlidersHorizontal className="size-7" aria-hidden />}
              titulo="Nenhum grupo de opções"
              descricao="Grupos deixam o cliente escolher tamanho, adicionais e variações de um item."
              acao={
                !podeEditar ? undefined : <Button data-guia="cardapio.grupo-novo" onClick={() => setDlgGrupo({ aberto: true, grupo: null })}>
                  <Plus strokeWidth={1.75} className="size-4" aria-hidden />
                  Novo grupo
                </Button>
              }
            />
          )}
          {grupos.isSuccess && grupos.data.length > 0 && (
            <div className="grid gap-4">
              {grupos.data.map((grupo) => (
                <GrupoCard
                  key={grupo.id}
                  grupo={grupo}
                  semItem={arvore.isSuccess && !gruposEmUso.has(grupo.id)}
                  ocupadoOpcaoId={ocupadoOpcaoId}
                  podeEditar={podeEditar}
                  aoEditarGrupo={(g) => setDlgGrupo({ aberto: true, grupo: g })}
                  aoNovaOpcao={(grupoId) => setDlgOpcao({ aberto: true, opcao: null, grupoId })}
                  aoEditarOpcao={(opcao) => setDlgOpcao({ aberto: true, opcao, grupoId: opcao.grupo_id })}
                  aoAlternarOpcao={aoAlternarOpcao}
                />
              ))}
            </div>
          )}
        </>
      )}

      {/* Fora do bloco de edição: o atendente não edita o cardápio, mas desliga o item que acabou. */}
      <DesligarItemDialog
        aberto={itemADesligar !== null}
        nome={itemADesligar?.nome ?? ''}
        carregando={dispItem.isPending}
        onEscolher={aoEscolherDesligar}
        onCancelar={() => setItemADesligar(null)}
      />

      {podeEditar && (
      <>
      <CategoriaDialog
        aberto={dlgCategoria.aberto}
        categoria={dlgCategoria.categoria}
        onFechar={() => setDlgCategoria((s) => ({ ...s, aberto: false }))}
      />
      <ItemDialog
        aberto={dlgItem.aberto}
        item={dlgItem.item}
        categoriaIdInicial={dlgItem.categoriaId}
        categorias={listaCategorias}
        onFechar={() => setDlgItem((s) => ({ ...s, aberto: false }))}
      />
      <CopiarItensDialog
        aberto={dlgCopiar.aberto}
        itemIds={dlgCopiar.itemIds}
        rotulo={dlgCopiar.rotulo}
        onFechar={() => setDlgCopiar((s) => ({ ...s, aberto: false }))}
      />
      <GrupoDialog
        aberto={dlgGrupo.aberto}
        grupo={dlgGrupo.grupo}
        onFechar={() => setDlgGrupo((s) => ({ ...s, aberto: false }))}
      />
      <OpcaoDialog
        aberto={dlgOpcao.aberto}
        opcao={dlgOpcao.opcao}
        grupoId={dlgOpcao.grupoId}
        grupos={grupos.data ?? []}
        onFechar={() => setDlgOpcao((s) => ({ ...s, aberto: false }))}
      />
      <ImportarCardapioDialog aberto={importarAberto} onFechar={() => setImportarAberto(false)} />
      </>
      )}
    </Pagina>
  )
}

function Esqueleto() {
  return (
    <div aria-busy="true" aria-label="Carregando cardápio" className="grid gap-4">
      {[0, 1].map((i) => (
        <Card key={i} className="p-4">
          <Skeleton className="h-6 w-1/3" />
          <div className="mt-4 grid gap-3">
            <Skeleton className="h-5" />
            <Skeleton className="h-5" />
          </div>
        </Card>
      ))}
    </div>
  )
}
