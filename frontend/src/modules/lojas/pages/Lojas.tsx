// Gestao das lojas da conta (multi-tenant): uma conta pode ter varias lojas. Lista as lojas,
// abre o editor da loja (perfil, entrega e horarios, em abas; ver FormularioLoja), permite tornar
// uma loja a ativa do painel e ativar/desativar (so o dono). Rota `/lojas`.
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Plus, Store } from 'lucide-react'
import { ApiError } from '@/shared/api_client'
import { useTenant } from '@/shared/tenant'
import {
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Skeleton,
  useToast,
  Contador,
  CaixaMarcar,
  Pagina,
  Card,
} from '@/shared/ui'
import type { LojaSaida as Loja } from '@/shared/contracts/_generated/lojas'
import { useAlterarAtivo, useLojas, useMinhasPermissoes } from '../api'
import { CardLoja } from '../components/CardLoja'
import { FormularioLoja } from '../components/FormularioLoja'
import { ZonasLojaDialog } from '../components/ZonasLojaDialog'

export default function Lojas() {
  const [incluirInativas, setIncluirInativas] = useState(false)
  const [form, setForm] = useState<{ loja: Loja | null; aba?: 'horarios' | 'entrega' } | null>(null)
  const [zonasDe, setZonasDe] = useState<Loja | null>(null)
  const [paraDesativar, setParaDesativar] = useState<Loja | null>(null)
  const [params, setParams] = useSearchParams()

  // Chegou de /lojas?novo=1 (do estado "sem loja" do shell): abre o cadastro ja e limpa o parametro.
  useEffect(() => {
    if (params.get('novo') !== '1') return
    setForm({ loja: null })
    params.delete('novo')
    setParams(params, { replace: true })
  }, [params, setParams])

  const { lojaAtiva, selecionarLoja } = useTenant()
  const { mostrarToast } = useToast()
  // Busca sempre com as inativas e filtra aqui: assim sabemos se existe alguma antes de oferecer o filtro.
  const consulta = useLojas(true)
  const alterar = useAlterarAtivo()
  // So pergunta as permissoes quando ja ha loja (no 1o acesso nao ha nada a descrever).
  const minhas = useMinhasPermissoes((consulta.data?.length ?? 0) > 0)

  const todas = useMemo(() => consulta.data ?? [], [consulta.data])
  // Chegou de /lojas?editar=horarios ou ?editar=entrega (links "Definir horário" e "Cadastrar bairros"
  // dos primeiros passos): abre a loja ativa já na aba pedida e limpa o parâmetro (cida-r9-006, cida-r12-001).
  const abaPedida = params.get('editar')
  useEffect(() => {
    if ((abaPedida !== 'horarios' && abaPedida !== 'entrega') || !lojaAtiva || !minhas.data) return
    const alvo = todas.find((l) => l.id === lojaAtiva.id)
    if (!alvo) return
    if (minhas.data[alvo.id]?.includes('lojas:gerir')) setForm({ loja: alvo, aba: abaPedida })
    params.delete('editar')
    setParams(params, { replace: true })
  }, [abaPedida, params, setParams, todas, lojaAtiva, minhas.data])
  const temInativas = todas.some((l) => !l.ativo)
  const lojas = useMemo(() => (incluirInativas ? todas : todas.filter((l) => l.ativo)), [todas, incluirInativas])
  // 403 raro (ex.: escopo de conta ambiguo). Sem loja NAO e 403: a api devolve lista vazia e o
  // usuario cai no mesmo estado vazio, de onde cria a 1a loja.
  const semConta = consulta.error instanceof ApiError && consulta.error.status === 403
  const algumDono = todas.some((l) => l.papel === 'dono')
  const total = lojas.length
  const abertas = lojas.filter((l) => l.aberta_agora === true).length
  const conectados = lojas.reduce((s, l) => s + l.numeros_whatsapp.conectados, 0)
  const ocupadoId = alterar.isPending ? (alterar.variables?.id ?? null) : null

  function alternarAtivo(loja: Loja) {
    if (loja.ativo) {
      setParaDesativar(loja)
      return
    }
    alterar.mutate(
      { id: loja.id, ativar: true },
      { onError: (e) => mostrarToast(e instanceof ApiError ? e.message : 'Não foi possível reativar a loja.', { tom: 'erro' }) },
    )
  }

  function confirmarDesativar() {
    const loja = paraDesativar
    if (!loja) return
    alterar.mutate(
      { id: loja.id, ativar: false },
      {
        onSuccess: () => setParaDesativar(null),
        onError: (e) => {
          setParaDesativar(null)
          mostrarToast(e instanceof ApiError ? e.message : 'Não foi possível desativar a loja.', { tom: 'erro' })
        },
      },
    )
  }

  return (
    <Pagina
      titulo="Lojas"
      descricao="Perfil, horários e área de entrega de cada loja da sua conta."
      acoes={
        <dl className="flex w-full justify-between gap-4 md:w-auto md:gap-6" aria-label="Resumo das lojas">
          <Contador valor={total} rotulo="Lojas" />
          <Contador valor={abertas} rotulo="Abertas" />
          <Contador valor={conectados} rotulo="Números" />
        </dl>
      }
      classNameAcoes="w-full md:w-auto"
      classNameCabecalho="mb-0"
    >
      <div className="mb-4 mt-3.5 flex flex-wrap items-center justify-between gap-3">
        {algumDono && (temInativas || incluirInativas) ? (
          <CaixaMarcar
            className="inline-flex text-tinta-2"
            rotulo="Mostrar lojas inativas"
            checked={incluirInativas}
            onChange={(e) => setIncluirInativas(e.target.checked)}
          />
        ) : (
          <span />
        )}
        {algumDono && (
          <Button type="button" onClick={() => setForm({ loja: null })}>
            <Plus aria-hidden strokeWidth={1.75} className="size-4" />
            Nova loja
          </Button>
        )}
      </div>

      {consulta.isPending && <EsqueletoLista />}
      {consulta.isError && !semConta && (
        <ErrorState aoTentarDeNovo={() => void consulta.refetch()} className="mt-2" />
      )}

      {(semConta || (consulta.isSuccess && total === 0)) && (
        <EmptyState
          className="mt-2"
          icone={<Store className="size-7" aria-hidden />}
          titulo="Nenhuma loja definida"
          acao={
            <Button type="button" onClick={() => setForm({ loja: null })}>
              <Plus aria-hidden strokeWidth={1.75} className="size-4" />
              Criar loja
            </Button>
          }
        />
      )}

      {consulta.isSuccess && total > 0 && (
        <div className="@container">
        <ul className={GRADE_LOJAS}>
          {lojas.map((loja) => {
            const ativaNoShell = lojaAtiva?.id === loja.id
            return (
              <li key={loja.id} className="flex min-w-0">
                <CardLoja
                  loja={loja}
                  ativaNoShell={ativaNoShell}
                  podeGerir={minhas.data?.[loja.id]?.includes('lojas:gerir') ?? false}
                  podeVerZonas={minhas.data?.[loja.id]?.includes('zonas_entrega:ver') ?? false}
                  ehDono={loja.papel === 'dono'}
                  alterandoAtivo={ocupadoId === loja.id}
                  onEditar={() => setForm({ loja })}
                  onVerZonas={() => setZonasDe(loja)}
                  onUsar={loja.ativo && !ativaNoShell ? () => selecionarLoja(loja.id) : undefined}
                  onAlternarAtivo={() => alternarAtivo(loja)}
                />
              </li>
            )
          })}
        </ul>
        </div>
      )}

      {form && <FormularioLoja key={form.loja?.id ?? 'nova'} loja={form.loja} abaInicial={form.aba} onFechar={() => setForm(null)} />}

      {zonasDe && <ZonasLojaDialog key={zonasDe.id} loja={zonasDe} onFechar={() => setZonasDe(null)} />}

      <ConfirmDialog
        aberto={paraDesativar != null}
        titulo="Desativar esta loja?"
        variante="destructive"
        textoConfirmar="Desativar"
        carregando={alterar.isPending}
        onConfirmar={confirmarDesativar}
        onCancelar={() => setParaDesativar(null)}
      >
        A loja <strong className="text-tinta">{paraDesativar?.nome}</strong> deixa de aparecer no painel e para de
        receber pedidos. Nada é apagado: você pode reativar quando quiser.
      </ConfirmDialog>
    </Pagina>
  )
}

/** Colunas pela largura do bloco (@container), não da tela: o menu lateral come 248 px e um cartão cobria o outro. */
const GRADE_LOJAS = 'grid gap-4 @xl:grid-cols-2 @5xl:grid-cols-3'

function EsqueletoLista() {
  return (
    <div aria-busy="true" aria-label="Carregando lojas" className="@container mt-2">
     <div className={GRADE_LOJAS}>
      {[0, 1, 2].map((i) => (
        <Card key={i} className="flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <Skeleton className="size-11 rounded-full" />
            <Skeleton className="h-5 w-1/2" />
          </div>
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-9 w-28" />
        </Card>
      ))}
     </div>
    </div>
  )
}
