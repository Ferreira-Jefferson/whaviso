// Equipe: quem tem acesso à conta e a cada loja. O dono convida por e-mail, escolhe cargo e lojas,
// cancela convites pendentes e tira o acesso de quem saiu. A api decide o acesso real (403/404).
import { useMemo, useState } from 'react'
import { UserPlus, Users } from 'lucide-react'
import { ApiError } from '@/shared/api_client'
import { useSessao } from '@/shared/auth'
import { useTenant } from '@/shared/tenant/context'
import { formatarData } from '@/shared/format'
import {
  Badge,
  Banner,
  Button,
  Card,
  ConfirmDialog,
  CopyLinkButton,
  Dialog,
  EmptyState,
  ErrorState,
  PageHeader,
  Select,
  Skeleton,
  useToast,
} from '@/shared/ui'
import {
  useAlterarAcesso,
  useCancelarConvite,
  useConvidar,
  useConvites,
  useGerarNovoLink,
  useMembros,
  type CargoConvite,
  type Membro,
} from '../api'
import { ConvidarDialog } from '../components/ConvidarDialog'
import { EnviarConviteWhats } from '../components/EnviarConviteWhats'
import { ROTULO_CARGO, agruparConvites, rotuloMembro, type GrupoConvite } from '../rotulos'

const OPCOES_CARGO: ReadonlyArray<{ value: CargoConvite; label: string }> = [
  { value: 'gerente', label: 'Gerente' },
  { value: 'atendente', label: 'Atendente' },
  { value: 'financeiro', label: 'Financeiro' },
  { value: 'convidado', label: 'Convidado' },
]

export default function Equipe() {
  const { lojas } = useTenant()
  const { userId } = useSessao()
  const membros = useMembros()
  const convites = useConvites()
  const convidar = useConvidar()
  const cancelar = useCancelarConvite()
  const alterar = useAlterarAcesso()
  const novoLink = useGerarNovoLink()
  const { mostrarToast } = useToast()
  const [linkNovo, setLinkNovo] = useState<{ email: string | null; link: string } | null>(null)

  const [abrirConvite, setAbrirConvite] = useState(false)
  const [erroConvite, setErroConvite] = useState<string | null>(null)
  const [linkCriado, setLinkCriado] = useState<string | null>(null)
  const [aCancelar, setACancelar] = useState<GrupoConvite | null>(null)
  const [aRemover, setARemover] = useState<Membro | null>(null)
  const [aTrocar, setATrocar] = useState<{ membro: Membro; papel: CargoConvite } | null>(null)

  const nomeLoja = useMemo(() => new Map(lojas.map((l) => [l.id, l.nome])), [lojas])
  const rotuloLoja = (id: string | null) => (id === null ? 'Todas as lojas' : (nomeLoja.get(id) ?? 'Loja'))
  const lojasAtivas = lojas.filter((l) => l.ativo !== false)
  const souDono = lojas.some((l) => l.papel === 'dono')

  function abrir() {
    setErroConvite(null)
    setLinkCriado(null)
    convidar.reset()
    setAbrirConvite(true)
  }

  function enviarConvite(dados: { email: string; papel: CargoConvite; lojaIds: string[] }) {
    setErroConvite(null)
    convidar.mutate(dados, {
      onSuccess: (link) => setLinkCriado(link),
      onError: (e) => setErroConvite(e instanceof ApiError ? e.message : 'Não foi possível criar o convite.'),
    })
  }

  function gerarNovoLink(g: GrupoConvite) {
    novoLink.mutate(g.convites, {
      onSuccess: (link) => setLinkNovo({ email: g.email, link }),
      onError: (e) =>
        mostrarToast(e instanceof ApiError ? e.message : 'Não foi possível gerar o novo link.', { tom: 'erro' }),
    })
  }

  function confirmarCancelar() {
    const g = aCancelar
    if (!g) return
    cancelar.mutate(g.convites.map((c) => c.id), {
      onSuccess: () => {
        setACancelar(null)
        mostrarToast('Convite cancelado.', { tom: 'sucesso' })
      },
      onError: (e) =>
        mostrarToast(e instanceof ApiError ? e.message : 'Não foi possível cancelar o convite.', { tom: 'erro' }),
    })
  }

  function confirmarRemover() {
    const m = aRemover
    if (!m) return
    alterar.mutate(
      { id: m.id, ativo: false },
      {
        onSuccess: () => {
          setARemover(null)
          mostrarToast('Acesso removido.', { tom: 'sucesso' })
        },
        onError: (e) =>
          mostrarToast(e instanceof ApiError ? e.message : 'Não foi possível remover o acesso.', { tom: 'erro' }),
      },
    )
  }

  function confirmarTroca() {
    const t = aTrocar
    if (!t) return
    alterar.mutate(
      { id: t.membro.id, papel: t.papel },
      {
        onSuccess: () => {
          setATrocar(null)
          mostrarToast('Cargo atualizado.', { tom: 'sucesso' })
        },
        onError: (e) =>
          mostrarToast(e instanceof ApiError ? e.message : 'Não foi possível trocar o cargo.', { tom: 'erro' }),
      },
    )
  }

  // Só o dono promove a gerente (a api nega ao gerente). Quem já é gerente mantém a opção na lista.
  function opcoesCargo(m: Membro): Array<{ value: CargoConvite; label: string }> {
    return OPCOES_CARGO.filter((o) => o.value !== 'gerente' || souDono || m.papel === 'gerente')
  }

  const ativos = (membros.data ?? []).filter((m) => m.ativo)
  const inativos = (membros.data ?? []).filter((m) => !m.ativo)
  const pendentes = agruparConvites(convites.data ?? [])

  return (
    <div>
      <PageHeader
        titulo="Acessos da equipe"
        descricao={
          lojas.some((l) => l.papel === 'dono')
            ? 'Convide gerentes, atendentes e o financeiro e escolha em quais lojas cada um entra.'
            : 'Convide atendentes e o financeiro e escolha em quais das suas lojas cada um entra.'
        }
        acoes={
          <Button variante="primary" onClick={abrir}>
            <UserPlus strokeWidth={1.75} className="size-4" aria-hidden />
            Convidar
          </Button>
        }
      />

      <div className="flex flex-col gap-8">
        <section className="flex flex-col gap-3" aria-labelledby="eq-pendentes">
          <h2 id="eq-pendentes" className="font-display text-lg font-bold text-tinta">
            Convites pendentes
          </h2>
          {convites.isPending && <Skeleton className="h-16 w-full" />}
          {convites.isError && <ErrorState aoTentarDeNovo={() => void convites.refetch()} />}
          {convites.isSuccess && pendentes.length === 0 && (
            <p className="text-sm text-tinta-2">Nenhum convite pendente.</p>
          )}
          <ul className="flex flex-col gap-2">
            {pendentes.map((c) => (
              <li key={c.chave}>
                <Card className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-tinta">{c.email ?? 'Convite por link'}</p>
                    <p className="text-sm text-tinta-2">
                      {ROTULO_CARGO[c.papel]} em {c.convites.map((x) => rotuloLoja(x.loja_id)).join(' e ')} · vale até {formatarData(c.expira_em)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {/* Gerar novo link cria outro convite igual: o gerente só recria cargos que ele pode convidar (a api nega gerente). */}
                    {(souDono || c.papel !== 'gerente') && (
                      <Button variante="secondary" loading={novoLink.isPending && novoLink.variables?.[0]?.id === c.convites[0]?.id} onClick={() => gerarNovoLink(c)}>
                        Gerar novo link
                      </Button>
                    )}
                    <Button variante="secondary" onClick={() => setACancelar(c)}>
                      Cancelar convite
                    </Button>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        </section>

        <section className="flex flex-col gap-3" aria-labelledby="eq-membros">
          <h2 id="eq-membros" className="font-display text-lg font-bold text-tinta">
            Quem tem acesso
          </h2>
          {membros.isPending && <Skeleton className="h-24 w-full" />}
          {membros.isError && (
            <ErrorState
              aoTentarDeNovo={() => void membros.refetch()}
              descricao={
                membros.error instanceof ApiError && membros.error.status === 403
                  ? 'Só o dono e o gerente veem a equipe.'
                  : undefined
              }
            />
          )}
          {membros.isSuccess && ativos.length === 0 && (
            <EmptyState
              icone={<Users className="size-7" aria-hidden />}
              titulo="Ninguém na equipe ainda"
              descricao="Convide a gerente de uma loja pelo e-mail dela."
            />
          )}
          <ul className="flex flex-col gap-2">
            {ativos.map((m) => (
              <li key={m.id}>
                <Card className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-tinta">{rotuloMembro(m)}</p>
                    {m.nome && m.email && <p className="truncate text-xs text-tinta-2">{m.email}</p>}
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <Badge tom={m.papel === 'dono' ? 'marca' : 'neutro'}>{ROTULO_CARGO[m.papel]}</Badge>
                      <span className="text-sm text-tinta-2">{rotuloLoja(m.loja_id)}</span>
                    </div>
                  </div>
                  {m.papel !== 'dono' && m.user_id !== userId && (
                    <div className="flex flex-wrap items-center gap-2">
                      <Select
                        className="w-48"
                        ariaLabel={`Cargo de ${rotuloMembro(m)} em ${rotuloLoja(m.loja_id)}`}
                        value={m.papel as CargoConvite}
                        options={opcoesCargo(m)}
                        onChange={(papel) => papel !== m.papel && setATrocar({ membro: m, papel })}
                      />
                      <Button variante="secondary" onClick={() => setARemover(m)}>
                        Tirar acesso
                      </Button>
                    </div>
                  )}
                </Card>
              </li>
            ))}
          </ul>
          {inativos.length > 0 && (
            <details className="text-sm text-tinta-2">
              <summary className="cursor-pointer">Acessos removidos ({inativos.length})</summary>
              <ul className="mt-2 flex flex-col gap-1">
                {inativos.map((m) => (
                  <li key={m.id}>
                    {rotuloMembro(m)} · {ROTULO_CARGO[m.papel]} em {rotuloLoja(m.loja_id)}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>

        <Banner tom="info">
          Gerente, atendente e financeiro entram só nas lojas que você liberar. Eles não veem o faturamento das outras lojas e
          não mexem na conta, no plano nem nas chaves.
        </Banner>
      </div>

      <ConvidarDialog
        aberto={abrirConvite}
        lojas={lojasAtivas.map((l) => ({ id: l.id, nome: l.nome }))}
        podeConvidarGerente={souDono}
        carregando={convidar.isPending}
        erro={erroConvite}
        link={linkCriado}
        onConfirmar={enviarConvite}
        onFechar={() => setAbrirConvite(false)}
      />

      <Dialog
        aberto={linkNovo != null}
        onFechar={() => setLinkNovo(null)}
        titulo="Novo link do convite"
        acoes={
          <Button variante="primary" onClick={() => setLinkNovo(null)}>
            Concluir
          </Button>
        }
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-tinta">
            O link antigo parou de funcionar. Envie este link{linkNovo?.email ? <> a <strong>{linkNovo.email}</strong></> : null}.
            O convite vale por 7 dias.
          </p>
          {linkNovo && <CopyLinkButton link={linkNovo.link} />}
          {linkNovo && <EnviarConviteWhats link={linkNovo.link} />}
          <Banner tom="atencao">Copie o link agora. Para ver outro, gere um novo link de novo.</Banner>
        </div>
      </Dialog>

      <ConfirmDialog
        aberto={aCancelar != null}
        titulo="Cancelar convite?"
        variante="destructive"
        textoConfirmar="Cancelar convite"
        textoCancelar="Voltar"
        carregando={cancelar.isPending}
        onConfirmar={confirmarCancelar}
        onCancelar={() => setACancelar(null)}
      >
        O link deixa de funcionar na hora. Você pode convidar de novo quando quiser.
      </ConfirmDialog>

      <ConfirmDialog
        aberto={aTrocar != null}
        titulo="Trocar o cargo?"
        textoConfirmar="Trocar cargo"
        textoCancelar="Voltar"
        carregando={alterar.isPending}
        onConfirmar={confirmarTroca}
        onCancelar={() => setATrocar(null)}
      >
        {aTrocar ? rotuloMembro(aTrocar.membro) : 'A pessoa'} passa de {aTrocar ? ROTULO_CARGO[aTrocar.membro.papel] : ''} para{' '}
        {aTrocar ? ROTULO_CARGO[aTrocar.papel] : ''} em {rotuloLoja(aTrocar?.membro.loja_id ?? null)}. A mudança vale na hora.
      </ConfirmDialog>

      <ConfirmDialog
        aberto={aRemover != null}
        titulo="Tirar o acesso?"
        variante="destructive"
        textoConfirmar="Tirar acesso"
        textoCancelar="Voltar"
        carregando={alterar.isPending}
        onConfirmar={confirmarRemover}
        onCancelar={() => setARemover(null)}
      >
        {aRemover ? rotuloMembro(aRemover) : 'A pessoa'} perde o acesso a {rotuloLoja(aRemover?.loja_id ?? null)} na hora.
      </ConfirmDialog>
    </div>
  )
}
