// Dialog para convidar alguém por e-mail: escolhe o cargo e as lojas liberadas. Depois de enviar,
// mostra o link do convite uma única vez (a api não guarda o link, só o hash).
import { useEffect, useState } from 'react'
import { Banner, Button, CopyLinkButton, Dialog, Field, Input, Select, type SelectOption } from '@/shared/ui'
import type { CargoConvite } from '../api'
import { RESUMO_CARGOS } from '../rotulos'
import { EnviarConviteWhats } from './EnviarConviteWhats'

export interface LojaOpcao {
  id: string
  nome: string
}

const OPCOES_CARGO: ReadonlyArray<SelectOption<CargoConvite>> = [
  { value: 'gerente', label: 'Gerente da loja' },
  { value: 'atendente', label: 'Atendente' },
  { value: 'financeiro', label: 'Financeiro' },
  { value: 'convidado', label: 'Convidado (só leitura)' },
]

const EMAIL_VALIDO = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

interface Props {
  aberto: boolean
  lojas: LojaOpcao[]
  carregando: boolean
  erro: string | null
  /** Link do convite criado; quando presente, o dialog mostra o link em vez do formulário. */
  link: string | null
  /** Só o dono convida gerente. Sem isto, o gerente vê só os cargos abaixo dele. */
  podeConvidarGerente?: boolean
  onConfirmar: (dados: { email: string; papel: CargoConvite; lojaIds: string[] }) => void
  onFechar: () => void
}

export function ConvidarDialog({ aberto, lojas, carregando, erro, link, podeConvidarGerente = true, onConfirmar, onFechar }: Props) {
  const [email, setEmail] = useState('')
  const [cargo, setCargo] = useState<CargoConvite>(podeConvidarGerente ? 'gerente' : 'atendente')
  const [marcadas, setMarcadas] = useState<ReadonlySet<string>>(new Set())
  const [tentou, setTentou] = useState(false)

  useEffect(() => {
    if (aberto) {
      setEmail('')
      setCargo(podeConvidarGerente ? 'gerente' : 'atendente')
      // Conta com uma loja só: a loja já vem marcada (não há o que escolher).
      setMarcadas(new Set(lojas.length === 1 ? [lojas[0]!.id] : []))
      setTentou(false)
    }
    // Só reinicia ao abrir: `lojas` muda de referência a cada render do pai.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto])

  const opcoesCargo = podeConvidarGerente ? OPCOES_CARGO : OPCOES_CARGO.filter((o) => o.value !== 'gerente')
  const emailLimpo = email.trim().toLowerCase()
  const emailOk = EMAIL_VALIDO.test(emailLimpo)
  const resumo = RESUMO_CARGOS.find((r) => r.cargo === cargo)!

  function alternar(id: string) {
    setMarcadas((atual) => {
      const novo = new Set(atual)
      if (novo.has(id)) novo.delete(id)
      else novo.add(id)
      return novo
    })
  }

  function confirmar() {
    if (carregando) return
    setTentou(true)
    if (!emailOk || marcadas.size === 0) return
    onConfirmar({ email: emailLimpo, papel: cargo, lojaIds: [...marcadas] })
  }

  if (link) {
    return (
      <Dialog
        aberto={aberto}
        onFechar={onFechar}
        titulo="Convite criado"
        acoes={
          <Button variante="primary" onClick={onFechar}>
            Concluir
          </Button>
        }
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-tinta">
            O convite vale por 7 dias. Envie este link a <strong>{emailLimpo}</strong>. A pessoa precisa entrar com
            esse mesmo e-mail.
          </p>
          <CopyLinkButton link={link} />
          <EnviarConviteWhats link={link} />
          <Banner tom="atencao">
            Copie o link agora. Por segurança, ele não aparece de novo. Se perder, use "Gerar novo link" na lista de
            convites pendentes.
          </Banner>
        </div>
      </Dialog>
    )
  }

  return (
    <Dialog
      aberto={aberto}
      onFechar={onFechar}
      titulo="Convidar para a equipe"
      acoes={
        <>
          <Button variante="primary" loading={carregando} onClick={confirmar}>
            Criar convite
          </Button>
          <Button variante="secondary" disabled={carregando} onClick={onFechar}>
            Cancelar
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {erro && <Banner tom="erro">{erro}</Banner>}

        <Field
          label="E-mail da pessoa"
          erro={tentou && !emailOk ? 'Informe um e-mail válido.' : undefined}
          dica="A pessoa entra com este e-mail (Google ou código). Sem ele, o convite não abre."
        >
          <Input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nome@exemplo.com"
            autoComplete="off"
          />
        </Field>

        <Field label="Cargo">
          <Select value={cargo} onChange={setCargo} options={opcoesCargo} ariaLabel="Cargo" />
        </Field>
        <p className="-mt-2 text-xs text-tinta-2">
          Motoboy não entra no painel: ele usa o link da tela Motoboys. Não precisa convidar.
        </p>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium text-tinta">Lojas liberadas</legend>
          {lojas.map((l) => (
            <label key={l.id} className="flex items-center gap-2 text-sm text-tinta">
              <input
                type="checkbox"
                className="size-4 accent-salvia"
                checked={marcadas.has(l.id)}
                onChange={() => alternar(l.id)}
              />
              {l.nome}
            </label>
          ))}
          {tentou && marcadas.size === 0 && <p className="text-sm text-barro">Escolha ao menos uma loja.</p>}
        </fieldset>

        <div className="rounded-card border border-linha bg-papel-2 p-3 text-sm">
          <p className="font-medium text-tinta">{resumo.titulo}</p>
          <p className="mt-1 text-tinta-2">Pode: {resumo.pode.join('; ')}.</p>
          <p className="mt-1 text-tinta-2">Não pode: {resumo.naoPode.join('; ')}.</p>
        </div>
      </div>
    </Dialog>
  )
}
