// Criar / editar item. Nome, descricao, preco (centavos), categoria e "sugerir no atendimento".
// A disponibilidade (ligar/desligar, esgotado) tem fluxo proprio na lista, nao fica aqui.
import { useEffect, useState } from 'react'
import { ApiError } from '@/shared/api_client'
import { Banner, Button, Dialog, Field, Input, MoneyInput, Select, Textarea, CaixaMarcar } from '@/shared/ui'
import { LIMITE_AVISO_CENTAVOS } from '@/shared/ui/centavosDeTexto'
import { brl } from '@/shared/format'
import type { ItemResolvido } from '@/shared/contracts/_generated/cardapio'
import { useAtualizarItem, useCriarItem, useDefinirGruposDoItem, useGrupos } from '../api'
import {
  DIAS_SEMANA,
  calcularExcecoes,
  diasDaProgramacao,
  excecoesAtuais,
  gruposDoItem,
  programacaoDeDias,
} from '../ligacoes'

interface Props {
  aberto: boolean
  /** Item em edicao; null cria um novo. */
  item: ItemResolvido | null
  /** Categoria pre-selecionada ao criar (a que o botao "+" pertence). */
  categoriaIdInicial: string
  /** `grupos`: ids dos grupos que a categoria ja da aos itens dela (heranca). */
  categorias: ReadonlyArray<{ id: string; nome: string; grupos: readonly string[] }>
  onFechar: () => void
}

/** Os grupos marcados (entre os que a tela mostra) sao os mesmos que o item tem hoje? */
function mesmosIds(atuais: readonly string[], marcados: ReadonlySet<string>, visiveis: ReadonlySet<string>): boolean {
  const a = new Set(atuais.filter((id) => visiveis.has(id)))
  const m = new Set([...marcados].filter((id) => visiveis.has(id)))
  return a.size === m.size && [...a].every((id) => m.has(id))
}

export function ItemDialog({ aberto, item, categoriaIdInicial, categorias, onFechar }: Props) {
  const criar = useCriarItem()
  const atualizar = useAtualizarItem()
  const definirGrupos = useDefinirGruposDoItem()
  const grupos = useGrupos()
  const [nome, setNome] = useState('')
  const [descricao, setDescricao] = useState('')
  const [preco, setPreco] = useState<number | null>(0)
  const [categoriaId, setCategoriaId] = useState('')
  const [sugerivel, setSugerivel] = useState(false)
  const [soEncomenda, setSoEncomenda] = useState(false)
  const [gruposMarcados, setGruposMarcados] = useState<Set<string>>(new Set())
  const [dias, setDias] = useState<number[]>([])
  const [erro, setErro] = useState<string | null>(null)
  // Preço alto que a dona já confirmou: o segundo clique em Salvar com o mesmo valor segue (kenji-r10-p3-03).
  const [precoConfirmado, setPrecoConfirmado] = useState<number | null>(null)
  const salvando = criar.isPending || atualizar.isPending || definirGrupos.isPending
  // Horario especial (feito fora desta tela) fica como esta; so os dias inteiros sao editaveis aqui.
  const horarioEspecial = item != null && diasDaProgramacao(item.programacao) === null
  const gruposAtivos = (grupos.data ?? []).filter((g) => g.ativo)

  useEffect(() => {
    if (!aberto) return
    setNome(item?.nome ?? '')
    setDescricao(item?.descricao ?? '')
    // Item novo abre sem preço: R$ 0,00 pré-preenchido deixava salvar sem o dono olhar (cida-r7v-02).
    setPreco(item ? item.preco_centavos : null)
    setCategoriaId(item?.categoria_id ?? categoriaIdInicial)
    setSugerivel(item?.sugerivel ?? false)
    setSoEncomenda(item?.so_encomenda ?? false)
    // Item novo já nasce com os grupos que a categoria dá (cida-l10-grupos-categoria).
    setGruposMarcados(
      new Set(item ? gruposDoItem(item) : (categorias.find((c) => c.id === categoriaIdInicial)?.grupos ?? [])),
    )
    setDias(item ? (diasDaProgramacao(item.programacao) ?? []) : [])
    setErro(null)
    setPrecoConfirmado(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só reinicia ao abrir; a lista de categorias recarrega sem apagar o que o dono marcou
  }, [aberto, item, categoriaIdInicial])

  async function salvar() {
    const n = nome.trim()
    if (!n) {
      setErro('Dê um nome para o item.')
      return
    }
    if (!categoriaId) {
      setErro('Escolha a categoria do item.')
      return
    }
    // O preço pode ficar vazio só quando ele vem dos tamanhos (cada tamanho acrescenta o seu valor).
    const precoDosTamanhos = gruposAtivos.some(
      (g) => gruposMarcados.has(g.id) && g.tipo === 'tamanho' && g.aplica_a_opcao_id === null && g.opcoes.some((o) => o.preco_centavos > 0),
    )
    // Preço vazio ou 0 só vale quando vem dos tamanhos. Item antigo de preço 0 segue editável sem mexer no preço.
    const semPreco = preco === null || (preco === 0 && (!item || item.preco_centavos !== 0))
    if (semPreco && !precoDosTamanhos) {
      setErro('Informe o preço do item. Se o preço muda por tamanho, marque o grupo de tamanhos em "Escolhas do cliente".')
      return
    }
    const mudouPreco = !item || item.preco_centavos !== preco
    if (preco !== null && preco >= LIMITE_AVISO_CENTAVOS && mudouPreco && precoConfirmado !== preco) {
      setPrecoConfirmado(preco)
      setErro(`Confira o preço: ${brl(preco)}. Se está certo, clique em Salvar de novo para confirmar. Se faltou a vírgula, corrija o valor.`)
      return
    }
    setErro(null)
    const desc = descricao.trim() || null
    const preco_centavos = preco ?? 0
    const programacao = horarioEspecial ? undefined : programacaoDeDias(dias)
    try {
      let id: string
      if (item) {
        await atualizar.mutateAsync({
          id: item.id,
          body: { nome: n, descricao: desc, preco_centavos, preco_por_tamanho: precoDosTamanhos, categoria_id: categoriaId, sugerivel, so_encomenda: soEncomenda, programacao },
        })
        id = item.id
      } else {
        const criado = await criar.mutateAsync({
          categoria_id: categoriaId,
          nome: n,
          descricao: desc,
          preco_centavos,
          preco_por_tamanho: precoDosTamanhos,
          sugerivel,
          so_encomenda: soEncomenda,
          programacao: programacao ?? null,
        })
        id = criado.id
      }
      // Trocar de categoria zera as excecoes no servidor; sem troca, mantem as que a tela nao mostra.
      const herdados = new Set(categorias.find((c) => c.id === categoriaId)?.grupos ?? [])
      const excecoes = calcularExcecoes({
        herdados,
        desejados: gruposMarcados,
        considerados: gruposAtivos.map((g) => g.id),
        existentes: item && item.categoria_id === categoriaId ? excecoesAtuais(item, [...herdados]) : [],
      })
      const atuais = item ? gruposDoItem(item) : []
      const mudou = item ? !mesmosIds(atuais, gruposMarcados, new Set(gruposAtivos.map((g) => g.id))) : excecoes.length > 0
      if (mudou || (item && item.categoria_id !== categoriaId)) await definirGrupos.mutateAsync({ id, excecoes })
      onFechar()
    } catch (e) {
      setErro(e instanceof ApiError ? e.message : 'Não foi possível salvar o item.')
    }
  }

  return (
    <Dialog
      aberto={aberto}
      onFechar={onFechar}
      titulo={item ? 'Editar item' : 'Novo item'}
      className="max-w-lg"
      acoes={
        <>
          <Button className="w-full" loading={salvando} onClick={() => void salvar()}>
            Salvar
          </Button>
          <Button variante="secondary" className="w-full" disabled={salvando} onClick={onFechar}>
            Cancelar
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {erro && <Banner tom="erro">{erro}</Banner>}
        <Field label="Nome">
          <Input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Pizza margherita" maxLength={80} autoFocus />
        </Field>
        <Field label="Descrição" dica="Mostrada ao cliente junto do item. Opcional.">
          <Textarea value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="Opcional" maxLength={500} />
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Preço">
            <MoneyInput
              value={preco}
              onChange={(v) => {
                // O aviso de preço alto vale só para o valor que o motivou: mexer no campo apaga o aviso (patricia-r11-002).
                if (precoConfirmado !== null && v !== precoConfirmado) {
                  setPrecoConfirmado(null)
                  setErro(null)
                }
                setPreco(v)
              }}
              avisarValorAlto
              valorSalvo={item ? item.preco_centavos : undefined}
            />
          </Field>
          <Field label="Categoria">
            <Select
              value={categoriaId}
              onChange={(id) => {
                setCategoriaId(id)
                // Trocar de categoria troca os grupos herdados: a marcação segue a categoria nova.
                setGruposMarcados(new Set(categorias.find((c) => c.id === id)?.grupos ?? []))
              }}
              options={categorias.map((c) => ({ value: c.id, label: c.nome }))}
            />
          </Field>
        </div>
        <CaixaMarcar variante="cartao" checked={sugerivel} onChange={(e) => setSugerivel(e.target.checked)} rotulo="O atendente pode sugerir este item no WhatsApp" />
        <CaixaMarcar variante="cartao"
          checked={soEncomenda}
          onChange={(e) => setSoEncomenda(e.target.checked)}
          rotulo="Só por encomenda"
          dica="O cliente só consegue pedir este item para outro dia, escolhendo a data. Não sai para agora."
        />
        <Field
          grupo
          label="Escolhas do cliente"
          dica="Marque os grupos de opções que o cliente deve responder neste item (tamanho, borda, adicionais)."
        >
          {gruposAtivos.length === 0 ? (
            <p className="text-sm text-tinta-2">Nenhum grupo criado ainda. Salve o item agora e crie o grupo na aba Grupos de opções: lá você marca este item no grupo.</p>
          ) : (
            <div className="flex flex-col gap-2">
              {gruposAtivos.map((g) => (
                <CaixaMarcar variante="cartao"
                  key={g.id}
                  checked={gruposMarcados.has(g.id)}
                  onChange={(e) => {
                    const v = e.target.checked
                    setGruposMarcados((atual) => {
                      const novo = new Set(atual)
                      if (v) novo.add(g.id)
                      else novo.delete(g.id)
                      return novo
                    })
                  }}
                  rotulo={g.obrigatorio ? `${g.nome} (obrigatório)` : g.nome}
                />
              ))}
            </div>
          )}
        </Field>
        <Field
          grupo
          label="Dias da semana"
          dica={
            horarioEspecial
              ? 'Este item tem um horário especial. Ele continua como está.'
              : 'Sem nenhum dia marcado, o item vale todos os dias. Os dias seguem o horário de Brasília.'
          }
        >
          <div className="flex flex-wrap gap-2">
            {DIAS_SEMANA.map((d) => {
              const ligado = dias.includes(d.valor)
              return (
                <button
                  key={d.valor}
                  type="button"
                  disabled={horarioEspecial}
                  aria-pressed={ligado}
                  onClick={() => setDias((a) => (ligado ? a.filter((x) => x !== d.valor) : [...a, d.valor]))}
                  className={
                    'min-h-11 min-w-12 rounded-input border px-3 text-sm font-medium transition-colors disabled:opacity-50 ' +
                    (ligado ? 'border-salvia bg-salvia-claro/40 text-salvia' : 'border-linha text-tinta hover:bg-papel-2')
                  }
                >
                  {d.curto}
                </button>
              )
            })}
          </div>
        </Field>
      </div>
    </Dialog>
  )
}
