// Allowlist de login (operador): lista de e-mails liberados para criar conta. Adicionar, aprovar
// (dispara o boas-vindas) e revogar. A seguranca real e a autorizacao na api (acessos_login:gerir).
import { useState, type FormEvent } from 'react'
import { ShieldCheck } from 'lucide-react'
import { ApiError } from '@/shared/api_client'
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Select,
  Skeleton,
  TableResponsive,
  useToast,
  type ColunaTabela,
  type SelectOption,
} from '@/shared/ui'
import { formatarDataHora } from '@/shared/format'
import { acessoStatus, type AcessoDTO, type AcessoStatus, type AcessoTipo } from '../contracts'
import { useAcessos, useAdicionarAcesso, useAprovarAcesso, useRevogarAcesso } from '../api'
import { usePermissoesConsole } from '@/shared/permissoes'

type FiltroStatus = AcessoStatus | 'todos'
type FiltroTipo = AcessoTipo | 'todos'

const ROTULO: Record<AcessoStatus, string> = {
  pendente: 'Pendente',
  aprovado: 'Aprovado',
  revogado: 'Revogado',
}
const TOM: Record<AcessoStatus, 'neutro' | 'sucesso' | 'atencao'> = {
  pendente: 'atencao',
  aprovado: 'sucesso',
  revogado: 'neutro',
}

const OPCOES_STATUS: ReadonlyArray<SelectOption<FiltroStatus>> = [
  { value: 'todos', label: 'Todos' },
  ...acessoStatus.options.map((s) => ({ value: s, label: ROTULO[s] })),
]

const OPCOES_TIPO: ReadonlyArray<SelectOption<FiltroTipo>> = [
  { value: 'todos', label: 'Todas as origens' },
  { value: 'tentativa', label: 'Tentaram entrar' },
  { value: 'manual', label: 'Manual e pagamento' },
]

function rotuloOrigem(a: AcessoDTO): string {
  if (a.tentativa) return 'Tentou entrar'
  return a.origem === 'pagamento' ? 'Pagamento' : 'Manual'
}

/** A api grava `convite:<id>` e `convite_retirado:<id>` na observação; o id da conta não vai para a tela. */
function rotuloObservacao(obs: string): string {
  if (obs.startsWith('convite_retirado:')) return 'Convite retirado'
  if (obs.startsWith('convite:')) return 'Convite de equipe'
  return obs
}

/** Espelha LIMITE_TENTATIVAS_HORA da api: acima disso as tentativas novas não viram linha. */
const LIMITE_TENTATIVAS_HORA = 20

function limiteDeTentativasAtingido(itens: ReadonlyArray<AcessoDTO>): boolean {
  const corte = Date.now() - 60 * 60 * 1000
  return itens.filter((a) => a.tentativa && new Date(a.criado_em).getTime() > corte).length >= LIMITE_TENTATIVAS_HORA
}

const DESCRICAO_SEM_PERMISSAO = 'O seu cargo no console não permite gerenciar os acessos de login. Peça a um administrador da operadora.'

function mensagem(e: unknown, padrao: string): string {
  return e instanceof ApiError ? e.message : padrao
}

/** `tentativas`: aba dos pedidos de primeiro acesso. `liberados`: e-mails cadastrados (manual, pagamento, convite). */
export type ModoPainelAcessos = 'todos' | 'tentativas' | 'liberados'

const TIPO_DO_MODO: Record<ModoPainelAcessos, FiltroTipo> = { todos: 'todos', tentativas: 'tentativa', liberados: 'manual' }

export function PainelAcessos({ modo = 'todos' }: { modo?: ModoPainelAcessos } = {}) {
  const { mostrarToast } = useToast()
  const [filtro, setFiltro] = useState<FiltroStatus>(modo === 'tentativas' ? 'pendente' : 'todos')
  const [tipoLivre, setTipo] = useState<FiltroTipo>('todos')
  const tipo = modo === 'todos' ? tipoLivre : TIPO_DO_MODO[modo]
  const [email, setEmail] = useState('')
  const [revogando, setRevogando] = useState<AcessoDTO | null>(null)
  const { permissoes } = usePermissoesConsole()

  const semPermissao = permissoes !== null && !permissoes.has('acessos_login:gerir')
  const lista = useAcessos(filtro === 'todos' ? undefined : filtro, tipo === 'todos' ? undefined : tipo)
  const adicionar = useAdicionarAcesso()
  const aprovar = useAprovarAcesso()
  const revogar = useRevogarAcesso()
  const itens = lista.data ?? []

  function enviar(e: FormEvent) {
    e.preventDefault()
    const valor = email.trim()
    if (!valor) return
    adicionar.mutate(
      { email: valor },
      {
        onSuccess: () => {
          setEmail('')
          mostrarToast('E-mail adicionado à lista de acessos.')
        },
        onError: (err) => mostrarToast(mensagem(err, 'Não foi possível adicionar o e-mail.'), { tom: 'erro' }),
      },
    )
  }

  const colunas: ReadonlyArray<ColunaTabela<AcessoDTO>> = [
    { chave: 'email', titulo: 'E-mail', principal: true, render: (a) => <span className="font-medium break-all">{a.email}</span> },
    {
      chave: 'status',
      titulo: 'Situação',
      render: (a) => <Badge tom={TOM[a.status]}>{ROTULO[a.status]}</Badge>,
    },
    {
      chave: 'aprovado_em',
      titulo: 'Aprovado em',
      render: (a) => (
        <span className="text-tinta-2">{a.aprovado_em ? formatarDataHora(a.aprovado_em) : 'Ainda não'}</span>
      ),
    },
    { chave: 'origem', titulo: 'Origem', render: (a) => (
        <div className="flex flex-col">
          <span className="text-tinta-2">{rotuloOrigem(a)}</span>
          {!a.tentativa && a.observacao && <span className="text-xs text-tinta-2">{rotuloObservacao(a.observacao)}</span>}
        </div>
      ),
    },
    {
      chave: 'boas_vindas',
      titulo: 'Boas-vindas',
      render: (a) => (
        <span className="text-tinta-2">{a.boas_vindas_enviado_em ? 'Enviado' : 'Não'}</span>
      ),
    },
    {
      chave: 'acoes',
      titulo: 'Ações',
      alinhar: 'direita',
      render: (a) => (
        <div className="flex justify-end gap-2">
          {a.status !== 'aprovado' && (
            <Button
              variante="secondary"
              loading={aprovar.isPending && aprovar.variables === a.id}
              onClick={() =>
                aprovar.mutate(a.id, {
                  onSuccess: () => mostrarToast('Acesso liberado. Boas-vindas na fila de envio.'),
                  onError: (err) => mostrarToast(mensagem(err, 'Não foi possível aprovar.'), { tom: 'erro' }),
                })
              }
            >
              Aprovar
            </Button>
          )}
          {a.status !== 'revogado' && (
            <Button
              variante="ghost"
              loading={revogar.isPending && revogar.variables === a.id}
              onClick={() => setRevogando(a)}
            >
              Revogar
            </Button>
          )}
        </div>
      ),
    },
  ]

  if (semPermissao) {
    return <ErrorState titulo="Sem permissão" descricao={DESCRICAO_SEM_PERMISSAO} />
  }

  return (
    <div className="flex flex-col gap-5">
      {modo !== 'tentativas' && (
      <Card className="p-4">
        <form onSubmit={enviar} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Field label="Adicionar e-mail">
              <Input
                id="novo-email"
                type="email"
                inputMode="email"
                autoComplete="off"
                placeholder="pessoa@restaurante.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </Field>
          </div>
          <Button type="submit" loading={adicionar.isPending}>
            Adicionar
          </Button>
        </form>
      </Card>
      )}

      <div className="flex items-center gap-3">
        <ShieldCheck className="size-5 text-salvia" />
        <Select
          ariaLabel="Filtrar por situação"
          value={filtro}
          onChange={(v) => setFiltro(v)}
          options={OPCOES_STATUS}
        />
        {modo === 'todos' && (
          <Select ariaLabel="Filtrar por origem" value={tipo} onChange={(v) => setTipo(v)} options={OPCOES_TIPO} />
        )}
      </div>

      {limiteDeTentativasAtingido(itens) && (
        <Card role="status" className="p-3 text-sm text-tinta-2">
          Limite de {LIMITE_TENTATIVAS_HORA} tentativas de login por hora atingido. Novas tentativas não aparecem na lista
          até a próxima hora.
        </Card>
      )}

      {lista.isPending ? (
        <Skeleton className="h-40 w-full" />
      ) : lista.isError ? (
        // 403 (cargo sem a permissão): "Sem permissão" com o texto padrão, nunca "não foi possível carregar".
        lista.error instanceof ApiError && lista.error.isForbidden ? (
          <ErrorState descricao={DESCRICAO_SEM_PERMISSAO} />
        ) : (
          <ErrorState titulo="Não foi possível carregar" descricao="Tente de novo em instantes." aoTentarDeNovo={() => void lista.refetch()} />
        )
      ) : itens.length === 0 ? (
        modo === 'tentativas' ? (
          <EmptyState
            titulo="Ninguém tentou entrar"
            descricao="Quem entra sem acesso aparece aqui. Aprove para liberar o primeiro acesso."
          />
        ) : (
          <EmptyState titulo="Nenhum e-mail na lista" descricao="Adicione um e-mail para liberar o primeiro acesso." />
        )
      ) : (
        <TableResponsive colunas={colunas} linhas={itens} chaveLinha={(a) => a.id} legenda="Acessos de login" />
      )}

      {revogando && (
        <ConfirmDialog
          aberto
          titulo="Revogar este acesso?"
          textoConfirmar="Revogar"
          textoCancelar="Cancelar"
          variante="destructive"
          carregando={revogar.isPending}
          onConfirmar={() =>
            revogar.mutate(revogando.id, {
              onSuccess: () => mostrarToast('Acesso revogado.'),
              onError: (err) => mostrarToast(mensagem(err, 'Não foi possível revogar.'), { tom: 'erro' }),
              onSettled: () => setRevogando(null),
            })
          }
          onCancelar={() => setRevogando(null)}
        >
          {revogando.email} deixa de poder criar conta e entrar no Whaviso.
        </ConfirmDialog>
      )}
    </div>
  )
}
