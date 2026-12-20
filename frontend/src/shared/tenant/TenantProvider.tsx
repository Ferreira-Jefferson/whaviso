// TenantProvider: carrega as lojas do usuario (GET /v1/lojas), guarda a loja ativa, aplica o
// branding e a envia no header `x-loja-id` (via api_client/loja_ativa). Trocar de loja limpa
// o cache de queries (nada de dado de uma loja pode aparecer na outra, SEC-001).
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { apiClient, definirLojaAtiva } from '../api_client'
import { useSessao } from '../auth'
import { aplicarBranding, calcularBranding } from './branding'
import { ListaLojas, type LojaResumo } from './contratos'
import { lerLojaSalva, salvarLoja } from './armazenamento'
import { TenantContext, type TenantState } from './context'

export const CHAVE_LOJAS = ['lojas'] as const

// Consultas que não dependem da loja ativa (lojas do usuário e as sondas de acesso, todas `semLoja`).
// Zerar as sondas faz a porta de acesso mostrar o splash e desmontar o shell: o seletor perde o
// estado e o aviso de troca de loja nunca aparece (kenji-r10-p3-01, tania-r11-001).
const CHAVES_SEM_LOJA: ReadonlySet<unknown> = new Set([CHAVE_LOJAS[0], 'elegibilidade', 'operador'])
const dependeDaLoja = (q: { queryKey: readonly unknown[] }) => !CHAVES_SEM_LOJA.has(q.queryKey[0])

export function TenantProvider({ children }: { children: ReactNode }) {
  const { status, userId } = useSessao()
  const qc = useQueryClient()
  const [escolhida, setEscolhida] = useState<string | null>(null)

  const consulta = useQuery({
    queryKey: CHAVE_LOJAS,
    enabled: status === 'logado',
    // Rota fora do escopo de loja: ainda nao ha loja ativa para enviar.
    queryFn: ({ signal }) => apiClient.get<LojaResumo[]>('/lojas', { schema: ListaLojas, semLoja: true, signal }),
    // Catalogo que quase nunca muda na sessao: mutacoes ja invalidam CHAVE_LOJAS na hora, entao
    // um staleTime de 5 min so corta o refetch de boas a cada navegacao, sem servir dado velho.
    staleTime: 5 * 60_000,
  })

  const lojas = useMemo(() => consulta.data ?? [], [consulta.data])

  // Loja ativa derivada: a escolhida se ainda existe; senao a salva do usuario; senao a primeira.
  const lojaAtiva = useMemo<LojaResumo | null>(() => {
    if (lojas.length === 0) return null
    const salva = userId ? lerLojaSalva(userId) : null
    return (
      lojas.find((l) => l.id === escolhida) ?? lojas.find((l) => l.id === salva) ?? lojas[0] ?? null
    )
  }, [lojas, escolhida, userId])

  // Enquanto /lojas carrega, semeia o header com a loja salva: a pagina monta ja e seus dados
  // correm em paralelo com /lojas (sem waterfall). Reconciliado abaixo quando /lojas responde.
  const semeada = consulta.isPending && status === 'logado' && userId ? lerLojaSalva(userId) : null
  const lojaAtivaId = lojaAtiva?.id ?? semeada
  // Sincroniza ANTES dos filhos consultarem: o header precisa estar certo na 1a requisicao.
  definirLojaAtiva(lojaAtivaId)

  // Loja salva que nao bate com a resposta de /lojas (removida/sem acesso): refaz o que foi
  // consultado com a loja semeada, agora com o header da loja real.
  // Registra a troca de loja aqui (e não no seletor): o seletor remonta quando a porta de acesso ou o
  // shell recarregam, e a ref dele voltava a null sem lembrar a loja anterior (tania-r11-001).
  const [trocaLoja, setTrocaLoja] = useState<{ nome: string; em: number } | null>(null)
  const idVistoRef = useRef<string | null>(null)
  const idVisto = lojaAtiva?.id ?? null
  const nomeVisto = lojaAtiva?.nome ?? null
  useEffect(() => {
    const anterior = idVistoRef.current
    idVistoRef.current = idVisto
    if (anterior === null || idVisto === null || anterior === idVisto) return
    setTrocaLoja({ nome: nomeVisto ?? '', em: Date.now() })
  }, [idVisto, nomeVisto])

  const semeadaRef = useRef<string | null>(null)
  useEffect(() => {
    if (semeada) semeadaRef.current = semeada
  }, [semeada])
  useEffect(() => {
    if (!consulta.isSuccess) return
    const usada = semeadaRef.current
    semeadaRef.current = null
    if (usada && usada !== lojaAtivaId) {
      void qc.resetQueries({ predicate: dependeDaLoja })
    }
  }, [consulta.isSuccess, lojaAtivaId, qc])

  // Loja ativa escolhida por padrão (a primeira da lista) também fica salva. Sem isso, uma loja nova
  // que passa a vir primeiro na lista trocaria a loja do dono sozinha (patricia-r7v-17).
  useEffect(() => {
    if (!lojaAtiva || !userId || !consulta.isSuccess) return
    const salva = lerLojaSalva(userId)
    if (salva == null || !lojas.some((l) => l.id === salva)) salvarLoja(userId, lojaAtiva.id)
  }, [lojaAtiva, lojas, userId, consulta.isSuccess])

  useEffect(() => {
    aplicarBranding(calcularBranding(lojaAtiva?.cores))
    return () => aplicarBranding(null)
  }, [lojaAtiva])

  // Sem sessao: esquece a escolha e limpa o escopo.
  useEffect(() => {
    if (status === 'deslogado') {
      setEscolhida(null)
      definirLojaAtiva(null)
    }
  }, [status])

  const selecionarLoja = useCallback(
    (id: string) => {
      if (!lojas.some((l) => l.id === id) || id === lojaAtivaId) return
      definirLojaAtiva(id)
      if (userId) salvarLoja(userId, id)
      // reset (nao so remove): zera o dado da loja anterior E refaz as queries ativas ja com o
      // novo header; resposta em voo da loja antiga e cancelada.
      void qc.resetQueries({ predicate: dependeDaLoja })
      setEscolhida(id)
    },
    [lojas, lojaAtivaId, userId, qc],
  )

  // Lista vazia com loja salva: o dono tirou o acesso (quem nunca teve loja não tem loja salva).
  const perdeuAcesso = consulta.isSuccess && lojas.length === 0 && userId != null && lerLojaSalva(userId) !== null

  const value = useMemo<TenantState>(
    () => ({
      lojas,
      lojaAtiva,
      status: consulta.isPending ? 'carregando' : consulta.isError ? 'erro' : 'ok',
      lojaSemeada: semeada !== null,
      perdeuAcesso,
      erro: consulta.error,
      trocaLoja,
      selecionarLoja,
      recarregar: () => void consulta.refetch(),
    }),
    [lojas, lojaAtiva, consulta, selecionarLoja, semeada, perdeuAcesso, trocaLoja],
  )

  return <TenantContext value={value}>{children}</TenantContext>
}
