import { useEffect, useMemo, useRef, useState } from 'react'
import { Plus } from 'lucide-react'
import { formatarCentavos } from '@/shared/format'
import { Button, CampoBusca, Card, cn } from '@/shared/ui'
import { buscarItens, type Achado, type ItemDaBusca } from '../busca_itens'
import { disponiveis, ehTamanho, partesDaAnterior, semSobras, type Linha, type Opcao } from '../itens_pedido'
import { ItemDoPedido } from './ItemDoPedido'

interface Props {
  itens: readonly ItemDaBusca[]
  linhas: readonly Linha[]
  aoMudarLinhas: (f: (ls: readonly Linha[]) => readonly Linha[]) => void
  /** Item aberto para edição. */
  aberta: number | null
  aoAbrir: (chave: number | null) => void
  subtotal: number
}

const concluidas = (ls: readonly Linha[]): Linha[] => ls.map((l) => (l.feito ? l : { ...l, feito: true, observacao: l.observacao.trim() }))

/** Itens do Novo pedido: a busca de um lado e o pedido, já com as escolhas dentro de cada item, do outro. */
export function ItensDoPedido({ itens, linhas, aoMudarLinhas, aberta, aoAbrir, subtotal }: Props) {
  const [texto, setTexto] = useState('')
  // Lançou: o campo limpa para o próximo nome, e o resultado fica à mão para lançar outro tamanho.
  const [ultima, setUltima] = useState('')
  const proxima = useRef(1)
  const raiz = useRef<HTMLDivElement>(null)
  const porId = useMemo(() => new Map(itens.map((i) => [i.item.id, i.item])), [itens])
  const consulta = texto.trim() || ultima
  const achados = useMemo(() => buscarItens(itens, consulta), [itens, consulta])

  // No celular o pedido fica abaixo da busca: traz o item aberto para a vista.
  useEffect(() => {
    if (aberta === null) return
    raiz.current?.querySelector(`[data-linha="${aberta}"]`)?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' })
  }, [aberta])

  function lancar(a: Achado, tamanho: Opcao | null) {
    const chave = proxima.current++
    const unico = a.item.grupos.filter(ehTamanho).map(disponiveis).find((o) => o.length === 1)?.[0] ?? null
    const ids = [a.opcaoNome, tamanho ?? unico, ...a.opcoes].filter((o) => o !== null).map((o) => o.id)
    const nova: Linha = {
      chave, itemId: a.item.id, grupoNome: a.grupoNome, quantidade: a.quantidade, opcoes: semSobras(a.item, new Set(ids)), observacao: '', feito: false,
    }
    aoMudarLinhas((ls) => [...concluidas(ls), nova])
    aoAbrir(chave)
    setUltima(consulta)
    setTexto('')
  }
  const mudar = (chave: number, p: Partial<Linha>) => aoMudarLinhas((ls) => ls.map((l) => (l.chave === chave ? { ...l, ...p } : l)))

  return (
    <div ref={raiz} className="@container">
      <div className="grid items-start gap-4 @3xl:grid-cols-2">
        <div className="grid min-w-0 gap-2">
          <CampoBusca
            rotulo="Escreva o que o cliente pediu"
            placeholder="Escreva o que o cliente pediu"
            autoComplete="off"
            valor={texto}
            aoMudar={(v) => { setTexto(v); setUltima('') }}
            onKeyDown={(e) => {
              const a = achados[0]
              if (e.key !== 'Enter') return
              e.preventDefault()
              if (texto.trim() && a) lancar(a, a.tamanho)
            }}
          />
          {consulta && achados.length === 0 && <p role="status" className="text-tinta-2">Nada encontrado com esse nome.</p>}
          {/* No celular, sem busca e com item lançado, a lista inteira empurraria o pedido para longe. */}
          <ul aria-label="Itens do cardápio" className={cn('grid gap-1.5 overflow-y-auto @3xl:max-h-120', !consulta && linhas.length > 0 ? 'hidden @3xl:grid' : 'max-h-96')}>
            {achados.map((a) => (
              <li key={a.chave}>
                <Card className="flex flex-col gap-2 bg-papel px-3 py-2 @md:flex-row @md:items-center">
                <div className="min-w-0 @md:flex-1">
                  <p className="font-bold leading-tight text-tinta">{a.quantidade > 1 ? `${a.quantidade}× ` : ''}{a.nome}</p>
                  <p className="text-miudo text-tinta-2">{[a.apoio, ...a.opcoes.map((o) => o.nome)].join(' · ')}</p>
                </div>
                <Precos achado={a} aoLancar={(t) => lancar(a, t)} />
                </Card>
              </li>
            ))}
          </ul>
        </div>

        <Card role="region" aria-label="Itens lançados" className="min-w-0 p-0">
          <div className="flex items-baseline justify-between border-b border-linha px-3 py-2 text-base font-bold text-tinta">
            <h4 className="font-sans font-bold">Pedido</h4>
            <span className="tabular-nums">{formatarCentavos(subtotal)}</span>
          </div>
          {linhas.length === 0 ? (
            <p className="p-3 text-tinta-2">Nenhum item.</p>
          ) : (
            <ul className="grid gap-2 p-2">
              {[...linhas].reverse().map((l) => {
                const item = porId.get(l.itemId)
                if (!item) return null
                return (
                  <ItemDoPedido
                    key={l.chave}
                    item={item}
                    linha={l}
                    aberto={aberta === l.chave}
                    anterior={aberta === l.chave ? partesDaAnterior(item, linhas, l) : []}
                    aoMudar={(p) => mudar(l.chave, p)}
                    aoAbrir={() => { aoMudarLinhas(concluidas); aoAbrir(l.chave) }}
                    aoConcluir={() => { aoMudarLinhas(concluidas); aoAbrir(null) }}
                    aoRemover={() => {
                      aoMudarLinhas((ls) => ls.filter((x) => x.chave !== l.chave))
                      if (aberta === l.chave) aoAbrir(null)
                    }}
                  />
                )
              })}
            </ul>
          )}
        </Card>
      </div>
    </div>
  )
}

/** Um botão por tamanho, com o preço cheio. Item sem tamanho tem um botão só. */
function Precos({ achado: a, aoLancar }: { achado: Achado; aoLancar: (t: Opcao | null) => void }) {
  const tamanhos = a.item.grupos.filter(ehTamanho).flatMap(disponiveis)
  const base = a.item.preco_centavos + (a.opcaoNome?.preco_centavos ?? 0)
  if (tamanhos.length === 0) {
    return (
      <Button type="button" tamanho="fino" variante="contorno" className="self-start @md:flex-none @md:self-center" aria-label={`Adicionar ${a.nome}, ${a.apoio}, ${formatarCentavos(base)}`} onClick={() => aoLancar(null)}>
        <Plus className="size-4" aria-hidden /> {formatarCentavos(base)}
      </Button>
    )
  }
  return (
    <div className="flex flex-wrap gap-1.5 @md:justify-end">
      {tamanhos.map((t) => (
        <Button
          key={t.id}
          type="button"
          tamanho="fino"
          variante={a.tamanho?.id === t.id ? 'primary' : 'contorno'}
          className="gap-1.5 whitespace-nowrap"
          aria-label={`Adicionar ${a.nome} ${t.nome}, ${formatarCentavos(base + t.preco_centavos)}`}
          onClick={() => aoLancar(t)}
        >
          {t.nome} <span className="font-normal">{formatarCentavos(base + t.preco_centavos)}</span>
        </Button>
      ))}
    </div>
  )
}
