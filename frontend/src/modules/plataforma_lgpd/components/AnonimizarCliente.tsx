// Anonimiza o cliente final (titular) a pedido. A operadora escolhe a conta e a loja, informa o
// telefone que o titular passou e o motivo. Nada de dado do cliente aparece na tela: o servidor
// acha o cliente pelo telefone. A confirmacao avisa que nao tem volta.
import { useEffect, useState } from 'react'
import { ApiError } from '@/shared/api_client'
import {
  Banner,
  Button,
  ConfirmDialog,
  ErrorState,
  Field,
  Input,
  Select,
  Textarea,
  type SelectOption,
} from '@/shared/ui'
import { rotulosContas } from './rotulos'
import { useAnonimizarCliente, useBuscaContas, useLojasDaConta } from '../api'

function useDebounce<T>(valor: T, ms: number): T {
  const [atual, setAtual] = useState(valor)
  useEffect(() => {
    const t = setTimeout(() => setAtual(valor), ms)
    return () => clearTimeout(t)
  }, [valor, ms])
  return atual
}

export function AnonimizarCliente() {
  const [busca, setBusca] = useState('')
  const [contaId, setContaId] = useState('')
  const [lojaId, setLojaId] = useState('')
  const [telefone, setTelefone] = useState('')
  const [motivo, setMotivo] = useState('')
  const [confirmando, setConfirmando] = useState(false)
  const [resultado, setResultado] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  const termo = useDebounce(busca.trim(), 300)
  const contas = useBuscaContas(termo)
  const ficha = useLojasDaConta(contaId || null)
  const anonimizar = useAnonimizarCliente()

  const itensContas = contas.data?.itens ?? []
  const rotulos = rotulosContas(itensContas)
  const opcoesContas: ReadonlyArray<SelectOption<string>> = [
    { value: '', label: 'Escolha a conta' },
    ...itensContas.map((c, i) => ({ value: c.id, label: rotulos[i]! })),
  ]
  const opcoesLojas: ReadonlyArray<SelectOption<string>> = [
    { value: '', label: 'Escolha a loja' },
    ...(ficha.data?.lojas ?? []).map((l) => ({ value: l.id, label: l.nome })),
  ]

  // 403 em qualquer consulta: o cargo nao abre esta area.
  const semPermissao = [contas.error, ficha.error].some((e) => e instanceof ApiError && e.isForbidden)
  if (semPermissao) return <ErrorState />

  const pronto = lojaId !== '' && telefone.trim().length > 0 && motivo.trim().length >= 3

  function executar() {
    setErro(null)
    anonimizar.mutate(
      { loja_alvo_id: lojaId, telefone: telefone.trim(), motivo: motivo.trim() },
      {
        onSuccess: (r) => {
          setConfirmando(false)
          setTelefone('')
          setMotivo('')
          setResultado(
            `Cliente anonimizado. ${r.enderecos_anonimizados} endereço(s) limpo(s) e ${r.pedidos_mantidos} pedido(s) mantido(s).`,
          )
        },
        onError: (e) => {
          setConfirmando(false)
          setResultado(null)
          setErro(e instanceof ApiError ? e.message : 'Não foi possível anonimizar.')
        },
      },
    )
  }

  return (
    <div className="flex max-w-xl flex-col gap-4">
      <Banner tom="atencao">
        Anonimizar não tem volta. O nome, o telefone, o documento e os endereços do cliente viram texto neutro. Os
        pedidos ficam. A ação fica no registro de eventos, sem dado pessoal.
      </Banner>

      {resultado && <Banner tom="sucesso">{resultado}</Banner>}
      {erro && <Banner tom="erro">{erro}</Banner>}

      <Field label="Buscar a conta pelo nome">
        <Input
          id="lgpd-busca"
          value={busca}
          autoComplete="off"
          placeholder="Nome do restaurante"
          onChange={(e) => {
            setBusca(e.target.value)
            setContaId('')
            setLojaId('')
          }}
        />
      </Field>
      {termo.length >= 2 && (
        <Select
          ariaLabel="Conta"
          value={contaId}
          options={opcoesContas}
          onChange={(v) => {
            setContaId(v)
            setLojaId('')
          }}
        />
      )}
      {contaId !== '' && (
        <Select ariaLabel="Loja" value={lojaId} options={opcoesLojas} onChange={setLojaId} />
      )}

      <Field label="Telefone do cliente (como ele informou)">
        <Input
          id="lgpd-telefone"
          inputMode="tel"
          autoComplete="off"
          placeholder="(11) 98765-4321"
          value={telefone}
          onChange={(e) => setTelefone(e.target.value)}
        />
      </Field>
      <Field label="Motivo (vai para o registro, sem dado pessoal)">
        <Textarea
          id="lgpd-motivo"
          rows={3}
          maxLength={300}
          placeholder="Ex.: pedido do titular por e-mail"
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
        />
      </Field>

      <div>
        <Button variante="destructive" disabled={!pronto} onClick={() => setConfirmando(true)}>
          Anonimizar cliente
        </Button>
      </div>

      <ConfirmDialog
        aberto={confirmando}
        titulo="Anonimizar este cliente?"
        textoConfirmar="Anonimizar"
        variante="destructive"
        carregando={anonimizar.isPending}
        onConfirmar={executar}
        onCancelar={() => setConfirmando(false)}
      >
        O cliente deixa de ser identificável nessa loja. Esta ação não pode ser desfeita.
      </ConfirmDialog>
    </div>
  )
}
