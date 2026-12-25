// Criar / editar grupo de opcoes (biblioteca). Nome, tipo, se e obrigatorio e o limite de escolhas.
// As opcoes do grupo sao gerenciadas na lista (nao aqui).
import { useEffect, useState } from 'react'
import { ApiError } from '@/shared/api_client'
import { AvisoSoDestaLoja } from '@/shared/trazer_de_loja'
import { Banner, Button, ConfirmDialog, Dialog, Field, Input, Select, CaixaMarcar, Recolhivel } from '@/shared/ui'
import type { TipoGrupo } from '@/shared/contracts/_generated/enums'
import type { GrupoSaida } from '@/shared/contracts/_generated/cardapio'
import { useApagarGrupo, useAtualizarGrupo, useCardapio, useCriarGrupo, useDefinirGruposDaCategoria, useDefinirGruposDoItem } from '../api'
import { calcularExcecoes, excecoesAtuais } from '../ligacoes'
import { OPCOES_TIPO_GRUPO } from '../estados'

interface Props {
  aberto: boolean
  /** Grupo em edicao; null cria um novo. */
  grupo: GrupoSaida | null
  onFechar: () => void
}

/** Campo numerico: '' vira null; qualquer outro valor, inteiro >= 0. */
function numero(v: string): number | null {
  const t = v.trim()
  if (t === '') return null
  const n = Number(t)
  return Number.isFinite(n) ? Math.max(0, Math.trunc(n)) : null
}

export function GrupoDialog({ aberto, grupo, onFechar }: Props) {
  const criar = useCriarGrupo()
  const atualizar = useAtualizarGrupo()
  const definirGrupos = useDefinirGruposDoItem()
  const definirGruposCategoria = useDefinirGruposDaCategoria()
  const apagar = useApagarGrupo()
  const [confirmaApagar, setConfirmaApagar] = useState(false)
  const [ligado, setLigado] = useState(true)
  const arvore = useCardapio()
  const [itensMarcados, setItensMarcados] = useState<Set<string>>(new Set())
  // Categorias que passam a usar o grupo neste salvamento (o vínculo existente não sai pela api).
  const [categoriasMarcadas, setCategoriasMarcadas] = useState<Set<string>>(new Set())
  // Categorias que já usavam o grupo e deixam de usar neste salvamento.
  const [categoriasSoltas, setCategoriasSoltas] = useState<Set<string>>(new Set())
  const categorias = arvore.data?.categorias ?? []
  const [nome, setNome] = useState('')
  const [tipo, setTipo] = useState<TipoGrupo>('customizado')
  const [obrigatorio, setObrigatorio] = useState(false)
  const [min, setMin] = useState('')
  const [max, setMax] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  // Grupo sem item não vale para nada: o 1º toque em Salvar avisa, o 2º confirma.
  const [avisoSemItem, setAvisoSemItem] = useState(false)
  const salvando = criar.isPending || atualizar.isPending || definirGrupos.isPending || definirGruposCategoria.isPending

  useEffect(() => {
    if (!aberto) return
    setNome(grupo?.nome ?? '')
    setTipo(grupo?.tipo ?? 'customizado')
    setObrigatorio(grupo?.obrigatorio ?? false)
    setLigado(grupo?.ativo ?? true)
    setConfirmaApagar(false)
    setMin(grupo ? String(grupo.min_escolhas) : '')
    setMax(grupo?.max_escolhas != null ? String(grupo.max_escolhas) : '')
    setItensMarcados(
      new Set(
        grupo
          ? (arvore.data?.categorias ?? []).flatMap((c) =>
              c.itens.filter((i) => i.grupos.some((x) => x.id === grupo.id)).map((i) => i.id),
            )
          : [],
      ),
    )
    setCategoriasMarcadas(new Set())
    setCategoriasSoltas(new Set())
    setErro(null)
    setAvisoSemItem(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto, grupo])

  async function salvar() {
    const n = nome.trim()
    if (!n) {
      setErro('Dê um nome para o grupo.')
      return
    }
    // Obrigatório sem mínimo é erro na api: o mínimo vira 1 sozinho.
    const minEscolhas = obrigatorio ? Math.max(1, numero(min) ?? 0) : (numero(min) ?? 0)
    // Tamanho é escolha única: o máximo é sempre 1 (a api também impõe).
    const maxEscolhas = tipo === 'tamanho' ? 1 : numero(max)
    if (maxEscolhas !== null && minEscolhas > maxEscolhas) {
      setErro('O mínimo não pode ser maior que o máximo.')
      return
    }
    setErro(null)
    const valeParaCategoria = !!grupo && categorias.some((c) => !categoriasSoltas.has(c.id) && c.grupos.some((g) => g.grupo_id === grupo.id))
    // Cardápio sem nenhum item ainda: não há o que marcar, então salva direto (liga aos itens depois).
    const existeItem = categorias.some((c) => c.itens.length > 0)
    if (existeItem && itensMarcados.size === 0 && !valeParaCategoria && categoriasMarcadas.size === 0 && !avisoSemItem) {
      setAvisoSemItem(true)
      return
    }
    const body = { nome: n, tipo, obrigatorio, min_escolhas: minEscolhas, max_escolhas: maxEscolhas }
    try {
      const grupoId = grupo ? grupo.id : (await criar.mutateAsync(body)).id
      if (grupo) await atualizar.mutateAsync({ id: grupo.id, body: { ...body, ativo: ligado } })
      // Categoria marcada: um PUT liga o grupo a ela inteira; os itens herdam e não precisam de exceção.
      for (const c of categorias) {
        if (!categoriasMarcadas.has(c.id)) continue
        const proxima = c.grupos.reduce((m, g) => Math.max(m, g.ordem + 1), 0)
        await definirGruposCategoria.mutateAsync({
          id: c.id,
          grupos: [...c.grupos.map((g) => ({ grupo_id: g.grupo_id, ordem: g.ordem })), { grupo_id: grupoId, ordem: proxima }],
        })
      }
      // Categoria desmarcada: um PUT tira o grupo dela (os itens deixam de herdar).
      for (const c of categorias) {
        if (!categoriasSoltas.has(c.id)) continue
        await definirGruposCategoria.mutateAsync({
          id: c.id,
          grupos: c.grupos.filter((g) => g.grupo_id !== grupoId).map((g) => ({ grupo_id: g.grupo_id, ordem: g.ordem })),
        })
      }
      // Liga ou desliga o grupo so nos itens cuja marcacao mudou (um PUT por item).
      for (const c of categorias) {
        if (categoriasMarcadas.has(c.id)) continue
        const solta = categoriasSoltas.has(c.id)
        const herdados = c.grupos.map((g) => g.grupo_id).filter((id) => !solta || id !== grupoId)
        for (const i of c.itens) {
          const tinha = !solta && i.grupos.some((x) => x.id === grupoId)
          const quer = itensMarcados.has(i.id)
          if (tinha === quer) continue
          const excecoes = calcularExcecoes({
            herdados: new Set(herdados),
            desejados: new Set(quer ? [grupoId] : []),
            considerados: [grupoId],
            existentes: excecoesAtuais(i, herdados),
          })
          await definirGrupos.mutateAsync({ id: i.id, excecoes })
        }
      }
      onFechar()
    } catch (e) {
      setErro(e instanceof ApiError ? e.message : 'Não foi possível salvar o grupo.')
    }
  }

  async function apagarGrupo() {
    if (!grupo) return
    try {
      await apagar.mutateAsync({ id: grupo.id })
      setConfirmaApagar(false)
      onFechar()
    } catch (e) {
      setConfirmaApagar(false)
      setErro(e instanceof ApiError ? e.message : 'Não foi possível apagar o grupo.')
    }
  }

  return (
    <Dialog
      aberto={aberto}
      onFechar={onFechar}
      titulo={grupo ? 'Editar grupo' : 'Novo grupo de opções'}
      className="max-w-lg"
      acoes={
        <>
          <Button type="button" className="w-full" loading={salvando} onClick={() => void salvar()}>
            {avisoSemItem ? 'Salvar mesmo assim' : 'Salvar'}
          </Button>
          <Button type="button" variante="secondary" className="w-full" disabled={salvando} onClick={onFechar}>
            Cancelar
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {erro && <Banner tom="erro">{erro}</Banner>}
        {obrigatorio && !(grupo?.opcoes ?? []).some((o) => o.ativo) && (
          <Banner tom="atencao">
            Este grupo é obrigatório e ainda não tem opções: os itens que usam o grupo ficam sem poder ser vendidos até
            você cadastrar ao menos uma opção. Salve o grupo e toque em &quot;Adicionar opção&quot;.
          </Banner>
        )}
        {avisoSemItem && !erro && (
          <Banner tom="atencao">
            Nenhum item marcado: este grupo não vale para nada e o cliente não vai vê-lo. Marque ao menos um item em
            &quot;Vale para estes itens&quot; ou toque em &quot;Salvar mesmo assim&quot;.
          </Banner>
        )}
        <Field label="Nome">
          <Input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Tamanho, Adicionais" maxLength={80} autoFocus />
        </Field>
        <Field label="Tipo" dica="Tamanho muda o preço base; adicional soma ao item; personalizado é livre.">
          <Select value={tipo} onChange={setTipo} options={OPCOES_TIPO_GRUPO} />
        </Field>
        <CaixaMarcar variante="cartao"
          checked={obrigatorio}
          onChange={(e) => {
            const v = e.target.checked
            setObrigatorio(v)
            if (v && (numero(min) ?? 0) < 1) setMin('1')
            // Obrigatório quase sempre é "escolha 1": sugere o máximo 1 (o dono pode mudar).
            if (v && max.trim() === '' && tipo !== 'tamanho') setMax('1')
            if (!v && (numero(min) ?? 0) >= 1) setMin('0')
          }}
          rotulo="Obrigatória"
        />
        <Recolhivel
          titulo="Mais opções (mínimo e máximo)"
          className="rounded-input border border-linha px-3 py-2"
          classNameTitulo="text-tinta"
        >
        <div className="mt-3 grid grid-cols-2 gap-4">
          <Field label="Mínimo" dica="Quantas opções o cliente precisa escolher no mínimo.">
            <Input
              value={min}
              onChange={(e) => {
                setMin(e.target.value)
                // Mínimo 1 ou mais torna a escolha obrigatória; mínimo 0 deixa de ser.
                setObrigatorio((numero(e.target.value) ?? 0) >= 1)
              }}
              inputMode="numeric"
              placeholder="0"
            />
          </Field>
          {tipo === 'tamanho' ? (
            <Field label="Máximo" dica="Tamanho é uma escolha só: o cliente escolhe 1 tamanho.">
              <Input value="1" readOnly disabled aria-label="Máximo de escolhas (fixo em 1 no tipo Tamanho)" />
            </Field>
          ) : (
            <Field label="Máximo" dica="Deixe em branco para não limitar.">
              <Input value={max} onChange={(e) => setMax(e.target.value)} inputMode="numeric" placeholder="Sem limite" />
            </Field>
          )}
        </div>
        </Recolhivel>
        <Field grupo label="Vale para estes itens" dica="O cliente responde este grupo ao pedir os itens marcados.">
          {itensMarcados.size === 0 && categoriasMarcadas.size === 0 && categorias.some((c) => c.itens.length > 0) && (
            <p className="mb-2 text-sm text-tinta-2">
              Marque os itens que vão pedir este grupo: sem item marcado, o cliente não vê o grupo.
            </p>
          )}
          {categorias.every((c) => c.itens.length === 0) ? (
            <p className="text-sm text-tinta-2">
              Nenhum item cadastrado ainda. Salve o grupo agora: depois de criar os itens, ligue este grupo a eles pelo
              item ou voltando aqui.
            </p>
          ) : (
            <div className="flex max-h-56 flex-col gap-3 overflow-y-auto pr-1">
              {categorias
                .filter((c) => c.itens.length > 0)
                .map((c) => {
                  const jaLigada = !!grupo && c.grupos.some((g) => g.grupo_id === grupo.id) && !categoriasSoltas.has(c.id)
                  const categoriaToda = jaLigada || categoriasMarcadas.has(c.id)
                  return (
                  <fieldset key={c.id} className="flex flex-col gap-1.5">
                    <legend className="mb-1 text-xs font-semibold uppercase tracking-wide text-tinta-2">{c.nome}</legend>
                    <CaixaMarcar variante="cartao"
                      checked={categoriaToda}
                      onChange={(e) => {
                        const v = e.target.checked
                        setAvisoSemItem(false)
                        if (grupo && c.grupos.some((g) => g.grupo_id === grupo.id)) {
                          setCategoriasSoltas((atual) => {
                            const novo = new Set(atual)
                            if (v) novo.delete(c.id)
                            else novo.add(c.id)
                            return novo
                          })
                          return
                        }
                        setCategoriasMarcadas((atual) => {
                          const novo = new Set(atual)
                          if (v) novo.add(c.id)
                          else novo.delete(c.id)
                          return novo
                        })
                      }}
                      rotulo={`Categoria inteira: ${c.nome}`}
                      dica={
                        jaLigada
                          ? 'O grupo vale para a categoria. Desmarque para tirar da categoria inteira.'
                          : 'Vale para todos os itens da categoria, inclusive os que você criar depois.'
                      }
                    />
                    {c.itens.map((i) => (
                      <CaixaMarcar variante="cartao"
                        key={i.id}
                        checked={(!jaLigada && categoriasMarcadas.has(c.id)) || itensMarcados.has(i.id)}
                        disabled={!jaLigada && categoriasMarcadas.has(c.id)}
                        onChange={(e) => {
                          const v = e.target.checked
                          setAvisoSemItem(false)
                          setItensMarcados((atual) => {
                            const novo = new Set(atual)
                            if (v) novo.add(i.id)
                            else novo.delete(i.id)
                            return novo
                          })
                        }}
                        rotulo={i.nome}
                      />
                    ))}
                  </fieldset>
                  )
                })}
            </div>
          )}
        </Field>
        {grupo && (
          <>
            <CaixaMarcar variante="cartao" checked={ligado} onChange={(e) => setLigado(e.target.checked)} rotulo="Grupo ligado (o cliente vê este grupo)" />
            <Button variante="ghost" className="w-full text-barro-texto" disabled={salvando} onClick={() => setConfirmaApagar(true)}>
              Apagar grupo
            </Button>
          </>
        )}
      </div>
      <ConfirmDialog
        aberto={confirmaApagar}
        titulo="Apagar este grupo?"
        textoConfirmar="Apagar grupo"
        variante="destructive"
        carregando={apagar.isPending}
        onConfirmar={() => void apagarGrupo()}
        onCancelar={() => setConfirmaApagar(false)}
      >
        O grupo &quot;{grupo?.nome}&quot; e as opções dele saem do cardápio e das listas. Os pedidos antigos continuam
        mostrando o que o cliente escolheu.
        <AvisoSoDestaLoja />
      </ConfirmDialog>
    </Dialog>
  )
}
