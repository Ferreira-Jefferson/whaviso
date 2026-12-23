// Conecta um canal ou troca a credencial. A credencial e WRITE-ONLY: campo de senha, sem
// autocompletar, e limpo assim que o envio termina (com sucesso ou nao). Nunca e exibida de volta.
import { useEffect, useId, useState } from 'react'
import { ApiError, mensagemDeErro } from '@/shared/api_client'
import { Banner, Button, Dialog, Field, Input, useToast } from '@/shared/ui'
import { CredencialCanal, type CanalEstado } from '@/shared/contracts/_generated/canais'
import { useLojaAtiva } from '@/shared/tenant'
import { useConectarCanal } from '../api'
import type { CANAIS } from '../estados'

interface Props {
  canal: (typeof CANAIS)[number] | null
  /** Estado atual (para pre-preencher a config nao secreta e saber se e troca). */
  atual: CanalEstado | undefined
  onFechar: () => void
}

export function ConectarCanalDialog({ canal, atual, onFechar }: Props) {
  const conectar = useConectarCanal()
  const { mostrarToast } = useToast()
  const loja = useLojaAtiva()
  const idForm = useId()
  const [credencial, setCredencial] = useState('')
  const [merchant, setMerchant] = useState('')
  const [rotulo, setRotulo] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [erroCred, setErroCred] = useState<string | undefined>()

  useEffect(() => {
    if (!canal) return
    setCredencial('')
    setMerchant(atual?.config.merchant_id ?? '')
    setRotulo(atual?.config.rotulo ?? '')
    setErro(null)
    setErroCred(undefined)
  }, [canal, atual?.config.merchant_id, atual?.config.rotulo])

  async function salvar() {
    if (!canal) return
    const c = CredencialCanal.safeParse(credencial)
    if (!c.success) {
      setErroCred('Credencial inválida: use ao menos 16 caracteres, sem espaços.')
      return
    }
    setErroCred(undefined)
    setErro(null)
    const config = {
      ...(merchant.trim() ? { merchant_id: merchant.trim() } : {}),
      ...(rotulo.trim() ? { rotulo: rotulo.trim() } : {}),
    }
    try {
      await conectar.mutateAsync({
        canal: canal.canal,
        credencial: c.data,
        ...(Object.keys(config).length > 0 ? { config } : {}),
      })
      mostrarToast(atual ? 'Credencial atualizada.' : `${canal.nome} conectado.`, { tom: 'sucesso' })
      onFechar()
    } catch (e) {
      // 403 e 503 têm texto próprio: só o dono conecta, e sem a integração liberada nada é guardado.
      setErro(
        e instanceof ApiError && e.isForbidden
          ? 'Só o dono da conta pode conectar ou trocar a credencial.'
          : e instanceof ApiError && e.status === 503
            ? 'Este canal ainda não foi liberado para a sua conta, então nada foi guardado. Fale com o suporte do Whaviso para liberar.'
            : mensagemDeErro(e, atual ? 'trocar a credencial' : `conectar o ${canal.nome}`),
      )
    } finally {
      setCredencial('')
    }
  }

  return (
    <Dialog
      aberto={canal !== null}
      onFechar={onFechar}
      titulo={canal ? `${atual ? 'Trocar credencial do' : 'Conectar'} ${canal.nome}` : 'Conectar canal'}
      className="max-w-md"
      acoes={
        <>
          <Button type="submit" form={idForm} className="w-full" loading={conectar.isPending}>
            {atual ? 'Trocar credencial' : 'Conectar'}
          </Button>
          <Button variante="secondary" className="w-full" disabled={conectar.isPending} onClick={onFechar}>
            Cancelar
          </Button>
        </>
      }
    >
      <form
        id={idForm}
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (!conectar.isPending) void salvar()
        }}
        noValidate
      >
        {loja && (
          <p className="rounded-input border border-linha bg-papel-2 px-3.5 py-2.5 text-sm text-tinta">
            {atual ? 'Este canal continua na loja ' : 'Este canal vai ficar na loja '}
            <strong>{loja.nome}</strong>.
            {!atual && ' Para ligar em outra loja, feche esta janela e troque a loja no topo da tela.'}
          </p>
        )}
        {erro && <Banner tom="erro">{erro}</Banner>}
        <Field
          label="Credencial de acesso"
          erro={erroCred}
          dica="Fornecida pelo canal. Fica guardada com segurança e não aparece de novo depois de salva."
        >
          <Input
            type="password"
            autoComplete="off"
            spellCheck={false}
            value={credencial}
            onChange={(e) => setCredencial(e.target.value)}
            autoFocus
          />
        </Field>
        <Field label="Identificação da loja no canal " dica="Por exemplo, o código do restaurante no iFood.">
          <Input value={merchant} maxLength={64} onChange={(e) => setMerchant(e.target.value)} />
        </Field>
        <Field label="Apelido ">
          <Input value={rotulo} maxLength={60} onChange={(e) => setRotulo(e.target.value)} />
        </Field>
      </form>
    </Dialog>
  )
}
