// Lancar item numa comanda aberta. O contrato do salao aceita { item_id, quantidade } e o
// servidor busca nome/preco no cardapio (snapshot); o preco NUNCA vem do cliente.
//
// O item e escolhido num seletor alimentado pela arvore do cardapio (GET /cardapio, via
// api_client, chamada HTTP, nao import do modulo cardapio). Mostramos nome + preco so para
// apresentacao; o que vai no corpo e o item_id escolhido.
import { useEffect, useMemo, useState } from 'react'
import { Minus, Plus } from 'lucide-react'
import { ApiError } from '@/shared/api_client'
import { Banner, Button, Dialog, Field, Input, Select, Skeleton } from '@/shared/ui'
import { formatarCentavos, rotuloPrecoItem } from '@/shared/format'
import { useItensCardapio, useLancarItem, type ItemCardapioResumo } from '../api'

interface Props {
  aberto: boolean
  /** Comanda que recebe o item; null quando nenhuma esta selecionada. */
  comandaId: string | null
  onFechar: () => void
}

/** Grupo obrigatório sem nenhuma opção disponível: a api tira o item da venda e a tela diz o motivo certo. */
function grupoSemOpcao(item: ItemCardapioResumo): string | null {
  const g = item.grupos.find(
    (x) =>
      x.obrigatorio &&
      x.aplica_a_opcao_id === null &&
      x.opcoes.filter((o) => o.disponivel).length < Math.max(x.min_escolhas, 1),
  )
  return g ? g.nome : null
}

/** Por que o item não pode ser lançado agora (kenji-r6-001): grupo obrigatório vazio ou dia/horário. */
function motivoIndisponivel(item: ItemCardapioResumo): string {
  const grupo = grupoSemOpcao(item)
  return grupo
    ? `${item.nome} não pode ser vendido: o grupo obrigatório "${grupo}" não tem opções. Cadastre uma opção no Cardápio.`
    : `${item.nome} não é vendido neste dia ou horário. Escolha outro item.`
}

export function LancarItemDialog({ aberto, comandaId, onFechar }: Props) {
  const lancar = useLancarItem()
  const itens = useItensCardapio()
  const [itemId, setItemId] = useState('')
  const [quantidade, setQuantidade] = useState(1)
  const [opcoesEscolhidas, setOpcoesEscolhidas] = useState<ReadonlySet<string>>(new Set())
  const [erro, setErro] = useState<string | null>(null)

  const lista = useMemo(() => itens.data ?? [], [itens.data])

  useEffect(() => {
    if (!aberto) return
    setItemId('')
    setQuantidade(1)
    setOpcoesEscolhidas(new Set())
    setErro(null)
  }, [aberto])

  // Opcoes do seletor: um placeholder + "Nome (R$ x,xx)". Ordenadas por categoria e nome.
  const opcoes = useMemo(() => {
    const ordenadas = [...lista].sort(
      (a, b) => a.categoria.localeCompare(b.categoria, 'pt-BR') || a.nome.localeCompare(b.nome, 'pt-BR'),
    )
    return [
      { value: '', label: 'Selecione um item' },
      ...ordenadas.map((item) => ({
        value: item.id,
        label: `${item.nome} (${rotuloPrecoItem(item)})${item.pedivel ? '' : grupoSemOpcao(item) ? ' - indisponível (grupo obrigatório sem opções)' : ' - indisponível agora (fora do dia ou horário)'}`,
      })),
    ]
  }, [lista])

  const item = useMemo(() => lista.find((i) => i.id === itemId) ?? null, [lista, itemId])

  function escolherItem(id: string) {
    setItemId(id)
    setOpcoesEscolhidas(new Set())
    setErro(null)
  }

  function alternarOpcao(idsDoGrupo: string[], id: string, unica: boolean) {
    const prox = new Set(opcoesEscolhidas)
    if (prox.has(id)) prox.delete(id)
    else {
      if (unica) idsDoGrupo.forEach((o) => prox.delete(o))
      prox.add(id)
    }
    setOpcoesEscolhidas(prox)
    setErro(null)
  }

  const precoUnitario = item
    ? item.preco_centavos +
      item.grupos.reduce((s, g) => s + g.opcoes.filter((o) => opcoesEscolhidas.has(o.id)).reduce((t, o) => t + o.preco_centavos, 0), 0)
    : 0

  async function salvar() {
    if (!comandaId) return
    if (!itemId) {
      setErro('Escolha um item do cardápio.')
      return
    }
    // Mesmo que o botão seja acionado por outro caminho, item fora do dia nunca vai para a api.
    if (item && !item.pedivel) {
      setErro(motivoIndisponivel(item))
      return
    }
    setErro(null)
    try {
      await lancar.mutateAsync({ id: comandaId, body: { item_id: itemId, quantidade, opcoes_ids: [...opcoesEscolhidas] } })
      onFechar()
    } catch (e) {
      setErro(e instanceof ApiError ? e.message : 'Não foi possível lançar o item.')
    }
  }

  const semItens = itens.isSuccess && lista.length === 0
  const podeSalvar = itens.isSuccess && lista.length > 0
  // Item fora do dia ou horário: a api recusa; a tela já trava o botão antes do clique.
  const indisponivel = item !== null && !item.pedivel

  return (
    <Dialog
      aberto={aberto}
      onFechar={onFechar}
      titulo="Lançar item"
      className="max-w-md"
      acoes={
        <>
          <Button className="w-full" loading={lancar.isPending} disabled={!podeSalvar || indisponivel} onClick={() => void salvar()}>
            Lançar
          </Button>
          <Button variante="secondary" className="w-full" disabled={lancar.isPending} onClick={onFechar}>
            Cancelar
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {erro && <Banner tom="erro">{erro}</Banner>}

        {itens.isPending && (
          <div aria-busy="true" aria-label="Carregando itens do cardápio" className="grid gap-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-11" />
          </div>
        )}

        {itens.isError && (
          <div className="flex flex-col gap-3">
            <Banner tom="erro">Não foi possível carregar o cardápio.</Banner>
            <Button variante="secondary" onClick={() => void itens.refetch()}>
              Tentar de novo
            </Button>
          </div>
        )}

        {semItens && (
          <Banner tom="info">
            Nenhum item disponível no cardápio. Cadastre ou ative itens no Cardápio para lançar na comanda.
          </Banner>
        )}

        {podeSalvar && (
          <>
            <Field label="Item do cardápio" dica="O preço e o nome vêm do cardápio, calculados pelo servidor no lançamento.">
              <Select ariaLabel="Item do cardápio" value={itemId} onChange={escolherItem} options={opcoes} />
            </Field>

            {item && indisponivel && (
              <Banner tom="atencao">{motivoIndisponivel(item)}</Banner>
            )}

            {item?.grupos.map((g) => {
              const unica = g.max_escolhas === 1
              const ids = g.opcoes.map((o) => o.id)
              return (
                <fieldset key={g.id} className="grid gap-1">
                  <legend className="text-sm font-bold text-tinta-2">
                    {g.nome}
                    {g.obrigatorio ? ' (obrigatório)' : ''}
                  </legend>
                  {g.opcoes
                    .filter((o) => o.disponivel)
                    .map((o) => (
                      <label key={o.id} className="flex min-h-11 items-center gap-2 text-sm">
                        <input
                          type={unica ? 'radio' : 'checkbox'}
                          name={`g-${g.id}`}
                          checked={opcoesEscolhidas.has(o.id)}
                          onChange={() => alternarOpcao(ids, o.id, unica)}
                        />
                        <span className="flex-1">{o.nome}</span>
                        {o.preco_centavos > 0 && <span className="text-tinta-2">+{formatarCentavos(o.preco_centavos)}</span>}
                      </label>
                    ))}
                </fieldset>
              )
            })}

            <Field label="Quantidade">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Diminuir quantidade"
                  onClick={() => setQuantidade((q) => Math.max(1, q - 1))}
                  className="inline-flex size-11 flex-none items-center justify-center rounded-pill border border-linha bg-cartao text-tinta hover:bg-papel-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-salvia"
                >
                  <Minus strokeWidth={1.75} className="size-4" aria-hidden />
                </button>
                <Input
                  value={String(quantidade)}
                  onChange={(e) => {
                    const n = Number(e.target.value.replace(/\D/g, ''))
                    setQuantidade(Math.min(99, Math.max(1, Number.isFinite(n) && n > 0 ? n : 1)))
                  }}
                  inputMode="numeric"
                  aria-label="Quantidade"
                  className="w-16 text-center tabular-nums"
                />
                <button
                  type="button"
                  aria-label="Aumentar quantidade"
                  onClick={() => setQuantidade((q) => Math.min(99, q + 1))}
                  className="inline-flex size-11 flex-none items-center justify-center rounded-pill border border-linha bg-cartao text-tinta hover:bg-papel-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-salvia"
                >
                  <Plus strokeWidth={1.75} className="size-4" aria-hidden />
                </button>
              </div>
            </Field>

            {item && (
              <p className="text-right text-sm font-semibold tabular-nums text-tinta">
                Total do item: {formatarCentavos(precoUnitario * quantidade)}
              </p>
            )}
          </>
        )}
      </div>
    </Dialog>
  )
}
