import { useState } from 'react'
import { Minus, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { formatarCentavos } from '@/shared/format'
import { Badge, BotaoIcone, Button, CampoBusca, Card, ChipAlternar, cn, Input } from '@/shared/ui'
import type { GrupoResolvido, ItemResolvido } from '@/shared/contracts/_generated/cardapio'
import { palavras } from '../busca_itens'
import {
  aMais, alternar, disponiveis, ehPrincipal, ehTamanho, escolhidas, estaCheio, gruposDaEdicao, gruposQueValem, minimoDoGrupo, nomeDoGrupo,
  precoUnitario, repetirPartes, resumo, tituloDaLinha, type Linha, type Parte,
} from '../itens_pedido'

/** Acima disto a lista de opções ganha um campo de busca. */
const LISTA_GRANDE = 12
const MAX_OBSERVACAO = 300

interface Props {
  item: ItemResolvido
  linha: Linha
  aberto: boolean
  /** O que a última unidade igual tinha. */
  anterior: readonly Parte[]
  aoMudar: (p: Partial<Linha>) => void
  aoAbrir: () => void
  aoConcluir: () => void
  aoRemover: () => void
}

/** Cartão de um item no Novo pedido. Fechado mostra o resumo; aberto deixa escolher tudo no próprio cartão. */
export function ItemDoPedido({ item, linha, aberto, anterior, aoMudar, aoAbrir, aoConcluir, aoRemover }: Props) {
  const { nome, etiqueta } = tituloDaLinha(item, linha)
  const grupoTamanho = gruposQueValem(item, linha.opcoes).find(ehTamanho)
  const variosTamanhos = grupoTamanho !== undefined && disponiveis(grupoTamanho).length > 1
  const faltaTamanho = grupoTamanho !== undefined && escolhidas(grupoTamanho, linha.opcoes).length === 0
  const unitario = precoUnitario(item, linha.opcoes)
  const tudoLivre = anterior.length > 1 && anterior.every((p) => p.livre)

  return (
    <li data-linha={linha.chave} className="scroll-mt-2 scroll-mb-32">
    <Card className={cn('grid gap-2 p-3', aberto && 'border-salvia bg-salvia-claro/50', !aberto && faltaTamanho && 'border-ambar')}>
      <div className="flex items-center gap-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
          <strong className="min-w-0 text-base leading-tight text-tinta">{nome}</strong>
          {etiqueta && !(aberto && variosTamanhos) && <Badge tom="marca">{etiqueta}</Badge>}
          {!aberto && faltaTamanho && <Badge tom="atencao">falta o tamanho</Badge>}
        </div>
        {!aberto && (
          <Button type="button" tamanho="fino" variante="contorno" aria-label={`Editar ${nome}`} onClick={aoAbrir}>
            Editar
          </Button>
        )}
        {aberto && tudoLivre && <BotaoRepetir className="flex-none" texto="Tudo igual à anterior" aoRepetir={() => aoMudar(repetirPartes(item, linha, anterior))} />}
        <BotaoIcone fino variante="perigoBorda" rotulo={`Remover ${nome}`} onClick={aoRemover}>
          <Trash2 className="size-4" aria-hidden />
        </BotaoIcone>
      </div>

      {aberto ? (
        <Edicao item={item} linha={linha} anterior={anterior} grupoTamanho={variosTamanhos ? grupoTamanho : undefined} aoMudar={aoMudar} />
      ) : (
        <Resumo item={item} linha={linha} />
      )}

      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-linha pt-2">
        <Quantidade nome={nome} valor={linha.quantidade} aoMudar={(quantidade) => aoMudar({ quantidade })} />
        <p className="ml-auto flex items-baseline gap-2 whitespace-nowrap tabular-nums">
          {linha.quantidade > 1 && !faltaTamanho && (
            <span className="text-sm text-tinta-2">
              {linha.quantidade} × {formatarCentavos(unitario)}
            </span>
          )}
          <strong className="text-base text-tinta">{formatarCentavos(unitario * linha.quantidade)}</strong>
        </p>
        {aberto && !faltaTamanho && (
          <Button type="button" tamanho="fino" className="flex-1 px-4 @md:flex-none" onClick={aoConcluir}>
            Concluir
          </Button>
        )}
      </div>
    </Card>
    </li>
  )
}

function Resumo({ item, linha }: { item: ItemResolvido; linha: Linha }) {
  const topicos = resumo(item, linha)
  if (topicos.length === 0) return null
  return (
    <ul className="grid list-disc gap-1 pl-7 marker:text-salvia">
      {topicos.map((t) => (
        <li key={t.chave}>
          <strong className="text-tinta">{t.titulo}</strong>
          {t.aviso && <span className={cn('ml-2 font-bold', t.alerta ? 'text-ambar-texto' : 'text-tinta-2')}>{t.aviso}</span>}
          <p className="flex gap-1.5 text-tinta-2">
            <span aria-hidden>-</span>
            <span className="min-w-0 break-words">{t.texto}</span>
          </p>
        </li>
      ))}
    </ul>
  )
}

function Quantidade({ nome, valor, aoMudar }: { nome: string; valor: number; aoMudar: (n: number) => void }) {
  return (
    <div role="group" aria-label={`Quantidade de ${nome}`} className="flex items-center rounded-input border border-linha-campo bg-cartao">
      <BotaoIcone fino rotulo={`Menos um ${nome}`} className="text-salvia" disabled={valor <= 1} onClick={() => aoMudar(valor - 1)}>
        <Minus className="size-4" aria-hidden />
      </BotaoIcone>
      <strong aria-live="polite" className="min-w-6 text-center text-base tabular-nums text-tinta">
        {valor}
      </strong>
      <BotaoIcone fino rotulo={`Mais um ${nome}`} className="text-salvia" disabled={valor >= 99} onClick={() => aoMudar(valor + 1)}>
        <Plus className="size-4" aria-hidden />
      </BotaoIcone>
    </div>
  )
}

/** A voltinha: copia o que a unidade anterior tinha nesta parte. */
function BotaoRepetir({ texto, rotulo, className, aoRepetir }: { texto: string; rotulo?: string; className?: string; aoRepetir: () => void }) {
  return (
    <Button type="button" tamanho="fino" variante="repetir" aria-label={rotulo} className={className} onClick={aoRepetir}>
      <RotateCcw className="size-3.5 flex-none" aria-hidden />
      <span className="min-w-0 break-words">{texto}</span>
    </Button>
  )
}

interface EdicaoProps {
  item: ItemResolvido
  linha: Linha
  anterior: readonly Parte[]
  grupoTamanho: GrupoResolvido | undefined
  aoMudar: (p: Partial<Linha>) => void
}

function Edicao({ item, linha, anterior, grupoTamanho, aoMudar }: EdicaoProps) {
  // Só guarda o que a pessoa abriu ou fechou. Sem escolha dela: o que faz parte do item abre até completar.
  const [abertos, setAbertos] = useState<Readonly<Record<string, boolean>>>({})
  const [observando, setObservando] = useState(false)
  const obs = linha.observacao.trim()

  const soltar = (chaves: readonly string[]) => setAbertos((a) => Object.fromEntries(Object.entries(a).filter(([k]) => !chaves.includes(k))))
  const repetir = (p: Parte) => {
    aoMudar(repetirPartes(item, linha, [p]))
    soltar([p.chave])
    if (p.chave === 'obs') setObservando(false)
  }
  const voltinha = (chave: string) => {
    const p = anterior.find((x) => x.chave === chave && x.livre)
    return p && <BotaoRepetir className="ml-auto min-w-0 font-normal" texto={p.texto} rotulo={`Repetir ${p.titulo}: ${p.texto}`} aoRepetir={() => repetir(p)} />
  }

  const grupos = gruposDaEdicao(item, linha).map((g) => {
    const n = escolhidas(g, linha.opcoes).length
    const aberto = abertos[g.id] ?? (ehPrincipal(g) && !estaCheio(g, n))
    return { g, n, aberto, solto: !ehPrincipal(g) && !aberto && n === 0 }
  })

  function marcar(g: GrupoResolvido, id: string) {
    const opcoes = alternar(item, linha.opcoes, g, id)
    aoMudar({ opcoes })
    // Completou (ou só cabia uma): recolhe e mostra o que foi marcado.
    if (estaCheio(g, escolhidas(g, opcoes).length)) soltar([g.id])
  }
  function terminarObservacao() {
    aoMudar({ observacao: obs })
    setObservando(false)
  }

  return (
    <>
      {grupoTamanho && (
        <div role="group" aria-label="Tamanho" className="flex flex-wrap gap-1.5">
          {disponiveis(grupoTamanho).map((o) => (
            <ChipAlternar key={o.id} fino className="flex-1 whitespace-nowrap" marcado={linha.opcoes.has(o.id)} aoMudar={(m) => { if (m) marcar(grupoTamanho, o.id) }}>
              {o.nome} <span className="font-normal">{formatarCentavos(item.preco_centavos + o.preco_centavos)}</span>
            </ChipAlternar>
          ))}
        </div>
      )}
      <div className="flex flex-wrap gap-1.5">
        {grupos.filter((x) => !x.solto).map(({ g, n, aberto }) => (
          <Grupo
            key={g.id}
            grupo={g}
            n={n}
            aberto={aberto}
            opcoes={linha.opcoes}
            voltinha={voltinha(g.id)}
            aoMarcar={(id) => marcar(g, id)}
            aoGirar={() => setAbertos((a) => ({ ...a, [g.id]: !aberto }))}
          />
        ))}
        {observando && (
          <div className="grid w-full gap-1.5 rounded-input border border-linha bg-cartao px-2.5 py-2">
            <div className="flex items-center gap-2">
              <strong className="text-tinta">Observação</strong>
              {voltinha('obs')}
            </div>
            <Input
              aria-label="Observação do item"
              autoFocus
              autoComplete="off"
              maxLength={MAX_OBSERVACAO}
              value={linha.observacao}
              onChange={(e) => aoMudar({ observacao: e.target.value })}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' && e.key !== 'Escape') return
                // O Esc aqui termina a observação; sem isto, ele fecharia a janela do pedido.
                e.preventDefault()
                e.stopPropagation()
                terminarObservacao()
              }}
            />
          </div>
        )}
        {grupos.filter((x) => x.solto).map(({ g }) => (
          <Button key={g.id} type="button" tamanho="fino" variante="contorno" onClick={() => setAbertos((a) => ({ ...a, [g.id]: true }))}>
            + {nomeDoGrupo(g)}
          </Button>
        ))}
        {!observando && (
          <Button
            type="button"
            tamanho="fino"
            variante={obs ? 'primary' : 'contorno'}
            className="max-w-full"
            aria-label={obs ? `Mudar observação: ${obs}` : undefined}
            onClick={() => setObservando(true)}
          >
            {obs ? <span className="min-w-0 break-words">Observação: <span className="font-normal">{obs}</span></span> : '+ Observação'}
          </Button>
        )}
      </div>
    </>
  )
}

interface GrupoProps {
  grupo: GrupoResolvido
  n: number
  aberto: boolean
  opcoes: ReadonlySet<string>
  voltinha: React.ReactNode
  aoMarcar: (id: string) => void
  aoGirar: () => void
}

function Grupo({ grupo: g, n, aberto, opcoes, voltinha, aoMarcar, aoGirar }: GrupoProps) {
  const [filtro, setFiltro] = useState('')
  const todas = disponiveis(g)
  const mais = aMais(g, n)
  const principal = ehPrincipal(g)
  const grande = aberto && todas.length > LISTA_GRANDE
  const ws = palavras(filtro)
  const visiveis = todas.filter((o) =>
    opcoes.has(o.id) || (aberto && (!grande || ws.every((w) => palavras(o.nome).some((p) => p.startsWith(w))))),
  )
  const escondeu = n < todas.length
  const falta = n < minimoDoGrupo(g)
  const conta = mais > 0 ? `${n}, ${mais} a mais` : g.max_escolhas !== null && g.max_escolhas > 1 ? `${n} de ${g.max_escolhas}` : falta ? 'escolha' : n > 1 ? String(n) : ''
  // Passou do combinado: ficam em destaque as últimas que a pessoa marcou.
  const doGrupo = new Set(g.opcoes.map((o) => o.id))
  const alem = new Set(mais > 0 ? [...opcoes].filter((id) => doGrupo.has(id)).slice(-mais) : [])

  return (
    <div role="group" aria-label={nomeDoGrupo(g)} className={cn('grid w-full gap-1.5 rounded-input border bg-cartao px-2.5 py-2', mais > 0 ? 'border-ambar' : 'border-linha')}>
      <div className="flex min-w-0 items-center gap-2">
        {principal ? (
          <strong className="flex-none text-tinta">{nomeDoGrupo(g)}</strong>
        ) : (
          <Button type="button" tamanho="fino" variante="ghost" className="flex-none gap-1.5 px-1" aria-expanded={aberto} onClick={aoGirar} disabled={!escondeu}>
            {escondeu && (aberto ? <Minus className="size-4" aria-hidden /> : <Plus className="size-4" aria-hidden />)}
            {nomeDoGrupo(g)}
          </Button>
        )}
        {conta && <span className={cn('flex-none font-bold', mais > 0 ? 'text-ambar-texto' : 'text-tinta-2')}>{conta}</span>}
        {aberto && voltinha}
      </div>
      {grande && <CampoBusca rotulo={`Buscar em ${nomeDoGrupo(g)}`} placeholder="Buscar na lista" valor={filtro} aoMudar={setFiltro} />}
      <div className="flex flex-wrap gap-1.5">
        {visiveis.map((o) => (
          <ChipAlternar key={o.id} fino alerta={alem.has(o.id)} marcado={opcoes.has(o.id)} aoMudar={() => aoMarcar(o.id)}>
            {o.nome}
            {o.preco_centavos > 0 && <span className="font-normal">+ {formatarCentavos(o.preco_centavos)}</span>}
          </ChipAlternar>
        ))}
        {principal && !aberto && escondeu && (
          <BotaoIcone fino variante="borda" className="border-linha-campo text-salvia" rotulo={`Trocar ou pôr mais em ${nomeDoGrupo(g)}`} onClick={aoGirar}>
            <Plus className="size-4" aria-hidden />
          </BotaoIcone>
        )}
      </div>
    </div>
  )
}
