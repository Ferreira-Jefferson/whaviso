// Modelo de tela: formulário em janela. Base real: modules/contas_pagar/components/FornecedorDialog.tsx.
import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ApiError } from '@/shared/api_client'
import { Banner, BotaoFecharDialog, Button, CaixaMarcar, Dialog, Field, Input, MoneyInput, Select, Textarea, useToast } from '@/shared/ui'

type Prazo = 'vista' | 'semana'
const PRAZOS: ReadonlyArray<{ value: Prazo; label: string }> = [
  { value: 'vista', label: 'À vista' },
  { value: 'semana', label: '7 dias' },
]

export function ModeloFormulario() {
  const [aberto, setAberto] = useState(false)
  return (
    <>
      <Button onClick={() => setAberto(true)}>Novo fornecedor</Button>
      {/* O formulário só existe com a janela aberta: cada abertura começa limpa. */}
      {aberto && <Janela aoFechar={() => setAberto(false)} />}
    </>
  )
}

function Janela({ aoFechar }: { aoFechar: () => void }) {
  const [nome, setNome] = useState('')
  const [minimo, setMinimo] = useState<number | null>(null)
  const [prazo, setPrazo] = useState<Prazo>('vista')
  const [obs, setObs] = useState('')
  const [avisar, setAvisar] = useState(true)
  const [erroNome, setErroNome] = useState<string>()
  const { mostrarToast } = useToast()
  const cliente = useQueryClient()
  const salvar = useMutation({
    mutationFn: async () => undefined, // no módulo real: apiClient.post(...)
    onSuccess: async () => {
      // Atualiza a lista atrás da janela.
      await cliente.invalidateQueries({ queryKey: ['kit', 'lista'] })
      mostrarToast('Fornecedor cadastrado.')
      aoFechar()
    },
  })

  return (
    <Dialog aberto onFechar={aoFechar} titulo="Novo fornecedor" className="max-w-lg" alteracaoNaoSalva={nome !== '' || obs !== '' || minimo !== null}>
      <form
        noValidate
        className="flex flex-col gap-4 text-left"
        onSubmit={(e) => {
          e.preventDefault()
          if (!nome.trim()) return setErroNome('Informe o nome do fornecedor.')
          salvar.mutate()
        }}
      >
        <Field label="Nome" erro={erroNome}>
          <Input value={nome} onChange={(e) => { setNome(e.target.value); setErroNome(undefined) }} autoComplete="organization" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Pedido mínimo" dica="Opcional.">
            <MoneyInput value={minimo} onChange={setMinimo} />
          </Field>
          <Field label="Prazo">
            <Select ariaLabel="Prazo" value={prazo} onChange={setPrazo} options={PRAZOS} />
          </Field>
        </div>
        <Field label="Observações">
          <Textarea rows={3} value={obs} onChange={(e) => setObs(e.target.value)} />
        </Field>
        <CaixaMarcar rotulo="Avisar quando a conta vencer" checked={avisar} onChange={(e) => setAvisar(e.target.checked)} />
        {salvar.isError && <Banner tom="erro">{salvar.error instanceof ApiError ? salvar.error.message : 'Não foi possível salvar.'}</Banner>}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" loading={salvar.isPending}>Cadastrar</Button>
          <BotaoFecharDialog>Cancelar</BotaoFecharDialog>
        </div>
      </form>
    </Dialog>
  )
}
