// Cadastro e edição do motoboy na própria tela Motoboys. Pede o essencial: nome, telefone,
// veículo e placa. Pix, regime de pagamento e escala ficam na tela Pessoas (o aviso diz onde).
// O telefone atual aparece só mascarado; para trocar, digite um número novo.
import { useState } from 'react'
import { Link } from 'react-router'
import { ApiError, lerLojaAtiva } from '@/shared/api_client'
import { Button, Dialog, ErrorState, Field, Input, PhoneInput, Select, Skeleton, useToast } from '@/shared/ui'
import type { TipoVeiculo } from '@/shared/contracts/_generated/enums'
import { useDetalheMotoboy, useSalvarMotoboy } from '../api'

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
  return (
    <Dialog
      aberto={aberto}
      onFechar={aoFechar}
      titulo={editar ? `Editar motoboy (${editar.lojaNome})` : 'Novo motoboy'}
      className="max-h-[calc(100dvh-2rem)] max-w-md overflow-y-auto"
    >
      {/* O <dialog> fica montado mesmo fechado: sem o `aberto`, o formulário nascia com a lista de
          lojas ainda vazia (carga direta da página) e guardava a loja em branco. */}
      {aberto && !editar && <Formulario key="novo" lojas={lojas} editar={null} atual={null} aoFechar={aoFechar} />}
      {editar && detalhe.isPending && <Skeleton className="h-40 w-full" />}
      {editar && detalhe.isError && <ErrorState aoTentarDeNovo={() => void detalhe.refetch()} />}
      {editar && detalhe.data && (
        <Formulario key={detalhe.data.id} lojas={lojas} editar={editar} atual={detalhe.data} aoFechar={aoFechar} />
      )}
    </Dialog>
  )
}

type DetalheAtual = NonNullable<ReturnType<typeof useDetalheMotoboy>['data']>

function Formulario({
  lojas, editar, atual, aoFechar,
}: { lojas: ReadonlyArray<LojaOpcao>; editar: Props['editar']; atual: DetalheAtual | null; aoFechar: () => void }) {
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
  const salvar = useSalvarMotoboy()
  const { mostrarToast } = useToast()

  function enviar() {
    const nomeLimpo = nome.trim()
    if (nomeLimpo === '') return setErro('Informe o nome do motoboy.')
    if (!lojaId) return setErro('Escolha a loja onde o motoboy atende.')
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
        <Input value={nome} onChange={(e) => setNome(e.target.value)} maxLength={120} autoFocus placeholder="Nome do motoboy" />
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
      <Field label="Telefone" dica={editar ? 'Deixe em branco para manter o telefone atual.' : undefined}>
        <PhoneInput value={telefone} onChange={setTelefone} />
      </Field>
      {atual?.telefone_mascarado && <p className="-mt-2 text-xs text-tinta-2">Atual: {atual.telefone_mascarado}</p>}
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
      {erro && <p role="alert" className="text-sm text-barro">{erro}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={salvar.isPending}>{editar ? 'Salvar' : 'Cadastrar'}</Button>
        <Button type="button" variante="secondary" disabled={salvar.isPending} onClick={aoFechar}>Cancelar</Button>
      </div>
    </form>
  )
}
