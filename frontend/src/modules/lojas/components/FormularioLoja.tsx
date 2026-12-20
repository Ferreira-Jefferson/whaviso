// Editor de UMA loja, em abas (Dialog modal): Perfil (nome + endereco), Entrega (zonas) e
// Horarios (disponibilidade). Perfil monta o payload no formato do contrato e valida com os
// schemas Zod ANTES de enviar (LojaCriarEntrada / LojaAtualizarEntrada); a api revalida.
// Entrega e Horarios operam na LOJA ATIVA do shell (apis escopadas por header x-loja-id): abrir
// o editor torna a loja ativa (selecionarLoja). Numa loja NOVA, Entrega/Horarios so valem depois
// que a loja existe (criar-depois-configurar): cria o perfil, torna a nova loja ativa e libera as
// abas no mesmo editor. Cores/logo (branding) e numeros de WhatsApp tem fluxos proprios.
import { useEffect, useRef, useState } from 'react'
import { ApiError } from '@/shared/api_client'
import { useTenant } from '@/shared/tenant'
import { Banner, Button, ConfirmDialog, Dialog, Field, Input, Switch, Tabs, useToast, type TabItem } from '@/shared/ui'
import {
  LojaAtualizarEntrada,
  LojaCriarEntrada,
  type LojaSaida as Loja,
} from '@/shared/contracts/_generated/lojas'
import { useAtualizarLoja, useCriarConta, useCriarLoja } from '../api'
import { MENSAGEM_LOJA_CRIADA, TOAST_LOJA_CRIADA_MS, enderecoFaltando, enderecoParaForm, montarEndereco, type EnderecoForm } from '../campos'
import { GestaoEntrega } from '../entrega/GestaoEntrega'
import { PainelDisponibilidade } from '../disponibilidade/Painel'
import { EditorEndereco } from './EditorEndereco'

function mensagemDeIssue(issue: { path: ReadonlyArray<PropertyKey>; message: string }): string {
  const campo = issue.path[0]
  if (campo === 'nome') return 'Informe um nome de 2 a 100 caracteres.'
  if (campo === 'sigla') return 'A sigla leva de 2 a 5 letras ou números, sem espaço. Exemplo: KEN.'
  if (campo === 'endereco')
    return 'Revise o endereço: rua, número, bairro, cidade, UF (2 letras) e CEP (8 dígitos) são obrigatórios.'
  return 'Revise os campos destacados e tente de novo.'
}

type Aba = 'perfil' | 'entrega' | 'horarios'

export function FormularioLoja({
  loja,
  onFechar,
  abaInicial = 'perfil',
}: {
  loja: Loja | null
  onFechar: () => void
  /** Aba aberta de início (ex.: o link "Definir horário" dos primeiros passos abre em Horários). */
  abaInicial?: Aba
}) {
  const { lojas, lojaAtiva, selecionarLoja } = useTenant()
  const { mostrarToast } = useToast()

  // Loja em edicao: a loja do prop; numa loja nova, null ate ser criada (criar-depois-configurar).
  const [lojaAtual, setLojaAtual] = useState<Loja | null>(loja)
  const [aba, setAba] = useState<Aba>(abaInicial)
  // Loja que deve virar ativa (para Entrega/Horarios operarem nela). A selecao so acontece quando
  // a lista de lojas do tenant ja a conhece (apos criar, ela chega pela invalidacao de ['lojas']).
  const [alvoSelecao, setAlvoSelecao] = useState<string | null>(loja?.id ?? null)

  useEffect(() => {
    if (alvoSelecao && lojas.some((l) => l.id === alvoSelecao)) selecionarLoja(alvoSelecao)
  }, [alvoSelecao, lojas, selecionarLoja])

  // Entrega/Horarios so renderizam quando a loja em edicao JA e a ativa do shell (senao as apis
  // escopadas por header consultariam a loja errada).
  const prontaParaConfig = lojaAtual != null && lojaAtiva?.id === lojaAtual.id

  const criar = useCriarLoja()
  const criarConta = useCriarConta()
  const atualizar = useAtualizarLoja()
  const salvando = criar.isPending || criarConta.isPending || atualizar.isPending

  const [nome, setNome] = useState(loja?.nome ?? '')
  const [sigla, setSigla] = useState(loja?.sigla ?? '')
  const [endereco, setEndereco] = useState<EnderecoForm>(() => enderecoParaForm(loja?.endereco ?? null))
  const [atendeSalao, setAtendeSalao] = useState(loja?.atende_salao ?? false)
  const [erro, setErro] = useState<string | null>(null)
  const [confirmandoDescarte, setConfirmandoDescarte] = useState(false)

  // Há dado digitado que ainda não foi salvo? Compara com a loja já salva (ou com o formulário
  // vazio, numa loja nova). Esc, clique fora e "Cancelar" só fecham direto quando não há nada a perder.
  const base = enderecoParaForm(lojaAtual?.endereco ?? null)
  const temAlteracao =
    nome.trim() !== (lojaAtual?.nome ?? '').trim() ||
    atendeSalao !== (lojaAtual?.atende_salao ?? false) ||
    (Object.keys(base) as Array<keyof EnderecoForm>).some(
      (k) => String(endereco[k] ?? '').trim() !== String(base[k] ?? '').trim(),
    )

  function pedirFechar() {
    if (salvando) return
    if (temAlteracao) setConfirmandoDescarte(true)
    else onFechar()
  }

  // O Esc fecha o <dialog> nativo antes da pergunta. Ao continuar editando, reabre o mesmo elemento:
  // o formulário continua montado dentro dele e mantém o que foi digitado (kenji-r14-001).
  const raiz = useRef<HTMLDivElement>(null)
  function continuarEditando() {
    setConfirmandoDescarte(false)
    const el = raiz.current?.closest('dialog')
    if (el && el.isConnected && !el.open) el.showModal()
  }

  function aoEnviar(e: React.FormEvent) {
    e.preventDefault()
    setErro(null)
    const nomeLimpo = nome.trim()
    const enderecoDto = montarEndereco(endereco)
    const faltando = enderecoFaltando(endereco)
    if (faltando.length > 0) {
      return setErro(
        `Falta preencher no endereço: ${faltando.join(', ')}. Preencha o endereço completo ou deixe todos os campos em branco.`,
      )
    }

    if (lojaAtual) {
      const corpo = { nome: nomeLimpo, sigla: sigla.trim(), endereco: enderecoDto, atende_salao: atendeSalao }
      const r = LojaAtualizarEntrada.safeParse(corpo)
      if (!r.success) return setErro(mensagemDeIssue(r.error.issues[0]!))
      atualizar.mutate(
        { id: lojaAtual.id, body: r.data },
        {
          onSuccess: (atualizada) => {
            setLojaAtual(atualizada)
            setSigla(atualizada.sigla)
            setAtendeSalao(atualizada.atende_salao)
            mostrarToast('Perfil da loja salvo.', { tom: 'sucesso' })
          },
          onError: (e2) => setErro(e2 instanceof ApiError ? e2.message : 'Não foi possível salvar a loja.'),
        },
      )
      return
    }

    const corpo = {
      nome: nomeLimpo,
      ...(enderecoDto ? { endereco: enderecoDto } : {}),
    }
    const r = LojaCriarEntrada.safeParse(corpo)
    if (!r.success) return setErro(mensagemDeIssue(r.error.issues[0]!))
    const dados = r.data
    const criarLoja = () =>
      criar.mutate(dados, {
        onSuccess: (nova) => {
          // Criar-depois-configurar: passa para modo edicao, torna a nova loja ativa (quando a lista
          // do tenant a conhecer) e libera Entrega/Horarios no mesmo editor.
          setLojaAtual(nova)
          setSigla(nova.sigla)
          setAlvoSelecao(nova.id)
          mostrarToast(MENSAGEM_LOJA_CRIADA, { tom: 'sucesso', duracaoMs: TOAST_LOJA_CRIADA_MS })
        },
        onError: (e2) => setErro(e2 instanceof ApiError ? e2.message : 'Não foi possível criar a loja.'),
      })

    // 1a loja: garante a conta (bootstrap idempotente) antes, senao POST /lojas nega por falta de
    // vinculo de dono. Com lojas ja existentes, a conta ja existe: cria direto.
    if (lojas.length === 0) {
      criarConta.mutate(
        { nome: nomeLimpo },
        {
          onSuccess: criarLoja,
          onError: (e2) => setErro(e2 instanceof ApiError ? e2.message : 'Não foi possível criar a conta.'),
        },
      )
      return
    }
    criarLoja()
  }

  const dicaConfig = (
    <div className="rounded-card border border-linha bg-papel-2 p-4 text-sm text-tinta-2">
      Salve o perfil para configurar a entrega e os horários desta loja.
    </div>
  )

  const preparando = (
    <div className="rounded-card border border-linha bg-papel-2 p-4 text-sm text-tinta-2">Preparando a loja...</div>
  )

  const painelPerfil = (
    <form onSubmit={aoEnviar} className="flex flex-col gap-6 text-left">
      {erro && <Banner tom="erro">{erro}</Banner>}
      {lojaAtual == null && lojas.length > 0 && (
        <Banner tom="info">
          Ao criar, esta aba passa a mostrar a nova loja
          {lojaAtiva ? ` (hoje ela mostra "${lojaAtiva.nome}")` : ''}. Para voltar, use o botão Trocar de loja.
        </Banner>
      )}

      <Field label="Nome da loja">
        <Input
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          placeholder="Ex.: Cantina da Praça"
          maxLength={100}
          autoComplete="off"
          autoFocus
        />
      </Field>

      {lojaAtual && (
        <Field
          label="Sigla do código do pedido"
          dica={`Abre o código dos pedidos desta loja, por exemplo ${sigla.trim().toUpperCase() || 'KEN'}-261215-001. Não pode repetir em outra loja da sua conta.`}
        >
          <Input
            value={sigla}
            onChange={(e) => setSigla(e.target.value.toUpperCase())}
            maxLength={5}
            autoComplete="off"
            className="max-w-32 uppercase"
          />
        </Field>
      )}

      {lojaAtual && (
        <section className="flex items-center justify-between gap-4 border-t border-linha pt-6">
          <div>
            <h3 className="font-display text-base font-semibold text-tinta">Atende no salão (mesas)</h3>
            <p className="mt-0.5 text-xs text-tinta-2">
              Ligue se a loja tem mesas e comandas. Desligado, o item Salão sai do menu desta loja.
            </p>
          </div>
          <Switch ligado={atendeSalao} onMudar={setAtendeSalao} rotulo="Atende no salão (mesas)" />
        </section>
      )}

      <section className="flex flex-col gap-3 border-t border-linha pt-6">
        <div>
          <h3 className="font-display text-base font-semibold text-tinta">Endereço</h3>
          <p className="mt-0.5 text-xs text-tinta-2">Onde a loja fica. Preencha o endereço completo (rua, número, bairro, cidade, UF e CEP) ou deixe todos os campos em branco.</p>
        </div>
        <EditorEndereco valor={endereco} onChange={setEndereco} />
      </section>

      <div className="flex flex-col-reverse gap-2 border-t border-linha pt-6 sm:flex-row sm:justify-end">
        <Button type="button" variante="secondary" onClick={pedirFechar} disabled={salvando}>
          {lojaAtual ? 'Fechar' : 'Cancelar'}
        </Button>
        <Button type="submit" loading={salvando}>
          {lojaAtual ? 'Salvar perfil' : 'Criar loja'}
        </Button>
      </div>
    </form>
  )

  const itens: TabItem[] = [
    { id: 'perfil', rotulo: 'Perfil', conteudo: painelPerfil },
    {
      id: 'entrega',
      rotulo: 'Entrega',
      conteudo: lojaAtual == null ? dicaConfig : prontaParaConfig ? <GestaoEntrega /> : preparando,
    },
    {
      id: 'horarios',
      rotulo: 'Horários',
      conteudo:
        lojaAtual == null ? dicaConfig : prontaParaConfig ? <PainelDisponibilidade nomeLoja={lojaAtual.nome} /> : preparando,
    },
  ]

  return (
    <>
      <Dialog
        aberto
        onFechar={pedirFechar}
        titulo={lojaAtual ? 'Editar loja' : 'Nova loja'}
        className="max-h-[88vh] max-w-3xl overflow-y-auto"
      >
        <div ref={raiz} hidden aria-hidden="true" />
        <Tabs itens={itens} ativa={aba} aoMudar={(id) => setAba(id as Aba)} ariaLabel="Seções da loja" />
        {/* Entrega e Horários não têm o rodapé do Perfil: sem este botão só o Esc fechava a janela. */}
        {aba !== 'perfil' && (
          <div className="mt-6 flex justify-end border-t border-linha pt-4">
            <Button type="button" variante="secondary" onClick={pedirFechar}>
              Fechar
            </Button>
          </div>
        )}
      </Dialog>
      <ConfirmDialog
        aberto={confirmandoDescarte}
        titulo="Descartar o que você digitou?"
        textoConfirmar="Descartar"
        textoCancelar="Continuar editando"
        variante="destructive"
        onConfirmar={onFechar}
        onCancelar={continuarEditando}
      >
        {lojaAtual
          ? 'Você mudou o perfil da loja e não salvou. Se fechar agora, a mudança se perde.'
          : 'Você começou a preencher a nova loja e não criou. Se fechar agora, o que digitou se perde.'}
      </ConfirmDialog>
    </>
  )
}
