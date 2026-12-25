// Cadastro e edição do motoboy na própria tela Motoboys. Pede o essencial: nome, telefone,
// veículo e placa. Pix, regime de pagamento e escala ficam na tela Pessoas (o aviso diz onde).
// O telefone atual aparece mascarado (dono/gerente tocam em "Mostrar número"); para trocar, digite um número novo.
import { useEffect, useRef, useState } from 'react'
import { ApiError, lerLojaAtiva } from '@/shared/api_client'
import { Banner, BotaoFecharDialog, Button, Dialog, ErrorState, Field, Input, PhoneInput, Select, Skeleton, TelefoneRevelavel, useToast, LinkTexto } from '@/shared/ui'
import type { TipoVeiculo } from '@/shared/contracts/_generated/enums'
import { AvisoMotoboyVariasLojas } from '@/shared/trazer_de_loja'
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
  // O formulário avisa se há dado digitado e não salvo: o Dialog pergunta antes de descartar.
  const sujo = useRef(false)
  function fecharSemPerguntar() {
    sujo.current = false
    aoFechar()
  }
  return (
    <Dialog
      aberto={aberto}
      onFechar={fecharSemPerguntar}
      alteracaoNaoSalva={() => sujo.current}
      avisoDescarte={
        editar
          ? 'Você mudou o cadastro do motoboy e não salvou. Se fechar agora, a mudança se perde.'
          : 'Você começou a preencher o novo motoboy e não cadastrou. Se fechar agora, o que digitou se perde.'
      }
      titulo={editar ? `Editar motoboy (${editar.lojaNome})` : 'Novo motoboy'}
      className="max-h-[calc(100dvh-2rem)] max-w-md overflow-y-auto"
    >
      {/* O <dialog> fica montado mesmo fechado: sem o `aberto`, o formulário nascia com a lista de
          lojas ainda vazia (carga direta da página) e guardava a loja em branco. */}
      {aberto && !editar && <Formulario key="novo" lojas={lojas} editar={null} atual={null} aoFechar={fecharSemPerguntar} sujo={sujo} />}
      {editar && detalhe.isPending && <Skeleton className="h-40 w-full" />}
      {editar && detalhe.isError && <ErrorState aoTentarDeNovo={() => void detalhe.refetch()} />}
      {editar && detalhe.data && (
        <Formulario key={detalhe.data.id} lojas={lojas} editar={editar} atual={detalhe.data} aoFechar={fecharSemPerguntar} sujo={sujo} />
      )}
    </Dialog>
  )
}

type DetalheAtual = NonNullable<ReturnType<typeof useDetalheMotoboy>['data']>

function Formulario({
  lojas, editar, atual, aoFechar, sujo,
}: {
  lojas: ReadonlyArray<LojaOpcao>
  editar: Props['editar']
  atual: DetalheAtual | null
  aoFechar: () => void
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
        <Select value={veiculo} onChange={(v) => setVeiculo(v as TipoVeiculo)} options={VEICULOS.map((v) => ({ ...v }))} />
      </Field>
      <Field label="Placa (opcional)">
        <Input value={placa} onChange={(e) => setPlaca(e.target.value)} maxLength={12} placeholder="ABC1D23" />
      </Field>
      {editar && <AvisoMotoboyVariasLojas />}
      <p className="text-xs text-tinta-2">
        Pix, forma de pagamento e escala ficam em{' '}
        <LinkTexto para="/pessoas" tom="atual">Pessoas</LinkTexto>.
      </p>
      {editar && <LinkMotoboy pessoaId={editar.pessoaId} lojaId={editar.lojaId} />}
      {erro && <p role="alert" className="text-sm text-barro-texto">{erro}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={salvar.isPending} disabled={precisaConfirmar}>{editar ? 'Salvar' : 'Cadastrar'}</Button>
        <BotaoFecharDialog disabled={salvar.isPending}>Cancelar</BotaoFecharDialog>
      </div>
    </form>
  )
}
