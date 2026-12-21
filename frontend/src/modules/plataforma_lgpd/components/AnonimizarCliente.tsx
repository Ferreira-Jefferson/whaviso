// Anonimiza o cliente final (titular) a pedido. A operadora informa so o telefone que o titular
// passou e o motivo. Nada de dado do cliente aparece na tela: o servidor acha o titular pelo telefone
// em todas as lojas. A confirmacao avisa que nao tem volta.
import { useState } from 'react'
import { ApiError } from '@/shared/api_client'
import {
  Banner,
  Button,
  ConfirmDialog,
  Field,
  Input,
  Textarea,
} from '@/shared/ui'
import { useAnonimizarCliente } from '../api'

export function AnonimizarCliente() {
  const [telefone, setTelefone] = useState('')
  const [motivo, setMotivo] = useState('')
  const [confirmando, setConfirmando] = useState(false)
  const [resultado, setResultado] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  const anonimizar = useAnonimizarCliente()

  const pronto = telefone.trim().length > 0 && motivo.trim().length >= 3

  function executar() {
    setErro(null)
    anonimizar.mutate(
      { telefone: telefone.trim(), motivo: motivo.trim() },
      {
        onSuccess: (r) => {
          setConfirmando(false)
          setTelefone('')
          setMotivo('')
          setResultado(
            `Titular anonimizado em ${r.lojas_anonimizadas} loja(s). ${r.enderecos_anonimizados} endereço(s) limpo(s) e ${r.pedidos_mantidos} pedido(s) mantido(s).`,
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
        Anonimizar não tem volta. O nome, o telefone, o documento e os endereços do titular viram texto neutro em
        todas as lojas. Os pedidos ficam. A ação fica no registro de eventos, sem dado pessoal.
      </Banner>

      {resultado && <Banner tom="sucesso">{resultado}</Banner>}
      {erro && <Banner tom="erro">{erro}</Banner>}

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
        titulo="Anonimizar este titular em todas as lojas?"
        textoConfirmar="Anonimizar"
        variante="destructive"
        carregando={anonimizar.isPending}
        onConfirmar={executar}
        onCancelar={() => setConfirmando(false)}
      >
        O titular deixa de ser identificável em todas as lojas. Esta ação não pode ser desfeita.
      </ConfirmDialog>
    </div>
  )
}
