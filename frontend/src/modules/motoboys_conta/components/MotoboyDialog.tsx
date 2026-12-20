// Cadastro e edição do motoboy na própria tela Motoboys. Pede o essencial: nome, telefone,
// veículo e placa. Pix, regime de pagamento e escala ficam na tela Pessoas (o aviso diz onde).
// O telefone atual aparece mascarado (dono/gerente tocam em "Mostrar número"); para trocar, digite um número novo.
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { ApiError, lerLojaAtiva } from '@/shared/api_client'
import { Banner, Button, ConfirmDialog, Dialog, ErrorState, Field, Input, PhoneInput, Select, Skeleton, TelefoneRevelavel, useToast } from '@/shared/ui'
import type { TipoVeiculo } from '@/shared/contracts/_generated/enums'
import { LinkMotoboy } from './LinkMotoboy'
import { revelarTelefoneMotoboy, useDetalheMotoboy, useMotoboysConta, useSalvarMotoboy } from '../api'

const semAcento = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase()

const VEICULOS: ReadonlyArray<{ value: TipoVeiculo; label: string }> = [
  { value: 'moto', label: 'Moto' },
  { value: 'bicicleta', label: 'Bicicleta' },
  { value: 'carro', label: 'Carro' },
  { value: 'a_pe', label: 'A pé' },
]

export interface LojaOpcao {
  id: string
  nome: string
}

interface Props {
  aberto: boolean
  aoFechar: () => void
  /** Lojas em que o usuário pode cadastrar (pode_gerir). */
  lojas: ReadonlyArray<LojaOpcao>
  /** null = cadastro novo; preenchido = edita aquela linha (pessoa) numa loja. */
  editar: { pessoaId: string; lojaId: string; lojaNome: string } | null
}

export function MotoboyDialog({ aberto, aoFechar, lojas, editar }: Props) {
  const detalhe = useDetalheMotoboy(editar?.pessoaId ?? null, editar?.lojaId ?? null)
  // O formulário avisa se há dado digitado e não salvo. Esc, clique fora e "Cancelar" perguntam antes
  // de descartar, como em "Nova loja"; sem nada digitado, fecham direto.
  const sujo = useRef(false)
  const [confirmandoDescarte, setConfirmandoDescarte] = useState(false)
  function pedirFechar() {
    if (sujo.current) setConfirmandoDescarte(true)
    else aoFechar()
  }
  // O Esc fecha o <dialog> nativo antes da pergunta. Ao continuar editando, reabre o mesmo elemento:
  // o formulário continua montado dentro dele e mantém o que foi digitado.
  const raiz = useRef<HTMLDivElement>(null)
  // Fechar a confirmação (inclusive pelo "Descartar") dispara o evento close dela, que chama
  // continuarEditando. Depois do descarte o pai já fechou a janela: não reabra (kenji-r13-001).
  const abertoAgora = useRef(aberto)
  abertoAgora.current = aberto
  function continuarEditando() {
    setConfirmandoDescarte(false)
    if (!abertoAgora.current) return
    const el = raiz.current?.closest('dialog')
    if (el && !el.open) el.showModal()
  }
  function fecharSemPerguntar() {
    sujo.current = false
    setConfirmandoDescarte(false)
    aoFechar()
  }
  return (
    <>
    <Dialog
      aberto={aberto}
      onFechar={pedirFechar}
      titulo={editar ? `Editar motoboy (${editar.lojaNome})` : 'Novo motoboy'}
      className="max-h-[calc(100dvh-2rem)] max-w-md overflow-y-auto"
    >
      <div ref={raiz} hidden aria-hidden="true" />
      {/* O <dialog> fica montado mesmo fechado: sem o `aberto`, o formulário nascia com a lista de
          lojas ainda vazia (carga direta da página) e guardava a loja em branco. */}
      {aberto && !editar && <Formulario key="novo" lojas={lojas} editar={null} atual={null} aoFechar={fecharSemPerguntar} aoPedirFechar={pedirFechar} sujo={sujo} />}
      {editar && detalhe.isPending && <Skeleton className="h-40 w-full" />}
      {editar && detalhe.isError && <ErrorState aoTentarDeNovo={() => void detalhe.refetch()} />}
      {editar && detalhe.data && (
        <Formulario key={detalhe.data.id} lojas={lojas} editar={editar} atual={detalhe.data} aoFechar={fecharSemPerguntar} aoPedirFechar={pedirFechar} sujo={sujo} />
      )}
    </Dialog>
    <ConfirmDialog
      aberto={confirmandoDescarte}
      titulo="Descartar o que você digitou?"
      textoConfirmar="Descartar"
      textoCancelar="Continuar editando"
      variante="destructive"
      onConfirmar={fecharSemPerguntar}
      onCancelar={continuarEditando}
    >
      {editar
        ? 'Você mudou o cadastro do motoboy e não salvou. Se fechar agora, a mudança se perde.'
        : 'Você começou a preencher o novo motoboy e não cadastrou. Se fechar agora, o que digitou se perde.'}
    </ConfirmDialog>
    </>
  )
}

type DetalheAtual = NonNullable<ReturnType<typeof useDetalheMotoboy>['data']>

function Formulario({
  lojas, editar, atual, aoFechar, aoPedirFechar, sujo,
}: {
  lojas: ReadonlyArray<LojaOpcao>
  editar: Props['editar']
  atual: DetalheAtual | null
  aoFechar: () => void
  aoPedirFechar: () => void
  sujo: { current: boolean }
}) {
  // Só guarda a escolha explícita do dono. A loja valendo é derivada: a escolhida, senão a loja
  // ativa do painel, senão a primeira. Assim o campo nunca mostra uma loja que o estado não tem.
  const [escolhida, setEscolhida] = useState<string | null>(null)
  const lojaId =
    editar?.lojaId ??
    (lojas.find((l) => l.id === escolhida)?.id ?? lojas.find((l) => l.id === lerLojaAtiva())?.id ?? lojas[0]?.id ?? '')
  const nomeLoja = lojas.find((l) => l.id === lojaId)?.nome ?? ''
  const [nome, setNome] = useState(atual?.nome ?? '')
  const [telefone, setTelefone] = useState<string | null>(null)
  const [veiculo, setVeiculo] = useState<TipoVeiculo>(atual?.entrega?.veiculo ?? 'moto')
  const [placa, setPlaca] = useState(atual?.entrega?.placa ?? '')
  const [erro, setErro] = useState<string | null>(null)
  // O dono confirmou que o nome repetido é outra pessoa (só vale para o cadastro novo).
  const [confirmouRepetido, setConfirmouRepetido] = useState(false)
  const salvar = useSalvarMotoboy()
  const conta = useMotoboysConta()
  const alvo = semAcento(nome)
  const parecidos = editar || alvo === '' ? [] : (conta.data?.itens ?? []).filter((m) => semAcento(m.nome) === alvo)
  const nestaLoja = parecidos.filter((m) => m.lojas.some((l) => l.loja_id === lojaId && l.ativo))
  const emOutras = parecidos.filter((m) => !nestaLoja.includes(m))
  const precisaConfirmar = nestaLoja.length > 0 && !confirmouRepetido
  const { mostrarToast } = useToast()

  const temAlteracao =
    nome.trim() !== (atual?.nome ?? '').trim() ||
    telefone != null ||
    veiculo !== (atual?.entrega?.veiculo ?? 'moto') ||
    placa.trim() !== (atual?.entrega?.placa ?? '').trim()
  useEffect(() => {
    sujo.current = temAlteracao
    return () => { sujo.current = false }
  }, [temAlteracao, sujo])

  function enviar() {
    const nomeLimpo = nome.trim()
    if (nomeLimpo === '') return setErro('Informe o nome do motoboy.')
    if (!lojaId) return setErro('Escolha a loja onde o motoboy atende.')
    if (precisaConfirmar) return setErro(null)
    setErro(null)
    salvar.mutate(
      { lojaId, pessoaId: editar?.pessoaId ?? null, nome: nomeLimpo, telefone, veiculo, placa, atual },
      {
        onSuccess: () => {
          mostrarToast(editar ? 'Motoboy atualizado.' : 'Motoboy cadastrado.', { tom: 'sucesso' })
          aoFechar()
        },
        onError: (e) => setErro(e instanceof ApiError ? e.message : 'Não foi possível salvar o motoboy.'),
      },
    )
  }

  return (
    <form
      className="flex flex-col gap-4 text-left"
      onSubmit={(e) => {
        e.preventDefault()
        enviar()
      }}
    >
      <Field label="Nome">
        <Input value={nome} onChange={(e) => { setNome(e.target.value); setConfirmouRepetido(false) }} maxLength={120} autoFocus placeholder="Nome do motoboy" />
      </Field>
      {!editar && lojas.length > 1 && (
        <div className="flex flex-col gap-2">
          <Field label="Loja" dica="Depois, marque as outras lojas em que ele também entrega.">
            <Select
              ariaLabel="Loja"
              value={lojaId}
              onChange={setEscolhida}
              options={lojas.map((l) => ({ value: l.id, label: l.nome }))}
            />
          </Field>
          <p className="rounded-input border border-linha bg-papel-2 px-3 py-2 text-sm text-tinta">
            O motoboy será cadastrado em <strong>{nomeLoja}</strong>.
          </p>
        </div>
      )}
      {!editar && lojas.length === 1 && (
        <p className="rounded-input border border-linha bg-papel-2 px-3 py-2 text-sm text-tinta">
          Loja do cadastro: <strong>{lojas[0]!.nome}</strong>
        </p>
      )}
      {nestaLoja.length > 0 && (
        <Banner tom="atencao">
          <div className="flex flex-col gap-2">
            <span>
              Já existe {nestaLoja.length === 1 ? `um motoboy chamado ${nestaLoja[0]!.nome}` : 'mais de um motoboy com esse nome'} nesta
              loja. Se é a mesma pessoa, não cadastre de novo: o acerto e o histórico dela ficariam divididos em dois cadastros.
            </span>
            {!confirmouRepetido && (
              <Button type="button" variante="secondary" onClick={() => setConfirmouRepetido(true)}>
                É outra pessoa: cadastrar mesmo assim
              </Button>
            )}
          </div>
        </Banner>
      )}
      {emOutras.length > 0 && (
        <Banner tom="atencao">
          Já existe na sua conta um motoboy com esse nome, que atende em{' '}
          {emOutras.flatMap((m) => m.lojas.filter((l) => l.ativo).map((l) => l.loja_nome)).join(', ') || 'outra loja'}. Se é a mesma
          pessoa, cancele e use &quot;Atende também em&quot; no cadastro dela.
        </Banner>
      )}
      <Field label="Telefone" dica={editar ? 'Deixe em branco para manter o telefone atual.' : undefined}>
        <PhoneInput value={telefone} onChange={setTelefone} />
      </Field>
      {!editar && telefone == null && (
        <p className="-mt-2 text-xs text-tinta-2">
          Sem telefone, o motoboy não recebe os avisos de entrega pelo WhatsApp. Você pode cadastrar assim e completar depois.
        </p>
      )}
      {atual?.telefone_mascarado && editar && (
        <p className="-mt-2 flex flex-wrap items-center gap-1 text-xs text-tinta-2">
          Atual:{' '}
          <TelefoneRevelavel
            mascarado={atual.telefone_mascarado}
            aoRevelar={() => revelarTelefoneMotoboy(editar.pessoaId, editar.lojaId)}
          />
        </p>
      )}
      <Field label="Veículo">
        <Select ariaLabel="Veículo" value={veiculo} onChange={(v) => setVeiculo(v as TipoVeiculo)} options={VEICULOS.map((v) => ({ ...v }))} />
      </Field>
      <Field label="Placa (opcional)">
        <Input value={placa} onChange={(e) => setPlaca(e.target.value)} maxLength={12} placeholder="ABC1D23" />
      </Field>
      <p className="text-xs text-tinta-2">
        Pix, forma de pagamento e escala ficam em{' '}
        <Link to="/pessoas" className="font-medium underline underline-offset-2">Pessoas</Link>.
      </p>
      {editar && <LinkMotoboy pessoaId={editar.pessoaId} lojaId={editar.lojaId} />}
      {erro && <p role="alert" className="text-sm text-barro">{erro}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={salvar.isPending} disabled={precisaConfirmar}>{editar ? 'Salvar' : 'Cadastrar'}</Button>
        <Button type="button" variante="secondary" disabled={salvar.isPending} onClick={aoPedirFechar}>Cancelar</Button>
      </div>
    </form>
  )
}
