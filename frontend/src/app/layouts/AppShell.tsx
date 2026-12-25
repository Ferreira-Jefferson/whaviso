// AppShell: layout autenticado (ver docs/pivot/mocks/shell/shell.html).
// Desktop: sidebar + topo (seletor de loja, estado ao vivo, sair). Mobile: topo + barra inferior
// com 4 areas fixas e "Mais". O conteudo (Outlet) so aparece com loja ativa; antes disso o shell
// mostra carregando, erro ou o estado "sem loja".
import { useEffect, useRef, useState } from 'react'
import { ENTRADA_ESTADO } from '../guards'
import { Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { ArrowRight, ChevronLeft, ChevronRight, LayoutDashboard, MoreHorizontal, Plus, Rocket, Store, X } from 'lucide-react'
import { BotaoSair } from './BotaoSair'
import { SeletorLoja, useTenant } from '@/shared/tenant'
import { useEstadoRealtime } from '@/shared/realtime'
import { BellLogo, BotaoIcone, Button, Card, EmptyState, ErrorState, LinkBotao, LinkTexto, Skeleton, cn } from '@/shared/ui'
import { GRUPOS_NAV, ROTA_INICIAL, ROTAS, ROTAS_SEM_LOJA, podeVerRota, rotaDisponivelNaLoja, type GrupoNav, type RotaModulo } from '../rotas'
import { useEhOperador } from '../sonda_operador'
import { usePermissoesLojaAtiva } from '../permissoes_loja'
import { tituloDaAba } from '../titulo_aba'
import { ID_CONTEUDO, PularConteudo } from '@/shared/ui/PularConteudo'
import { BotaoGuia, GuiaProvider } from '@/shared/guia'
import { useOnboarding } from '@/modules/onboarding/api'
import { INFO_ETAPA, proximaEtapaDoCargo } from '@/modules/onboarding/estados'

const FOCO = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-salvia'

/** Grupo do item cuja rota casa com o caminho atual (para manter a seção aberta). */
function useGrupoAtivo(): GrupoNav | undefined {
  const { pathname } = useLocation()
  return ROTAS.find((r) => pathname === `/${r.caminho}` || pathname.startsWith(`/${r.caminho}/`))?.grupo
}

function useTituloDaAba() {
  const { pathname } = useLocation()
  const { lojaAtiva } = useTenant()
  const nome = lojaAtiva?.nome ?? null
  useEffect(() => {
    document.title = tituloDaAba(pathname, nome)
  }, [pathname, nome])
}

/** Conta que ainda nao tem loja: o menu mostra so o cadastro da loja, sem o resto do painel. */
function useSemLoja(): boolean {
  const { status, lojas } = useTenant()
  return status === 'ok' && lojas.length === 0
}

/** Rotas do menu: respeita a permissao e, sem loja, so deixa o cadastro da 1a loja. */
function rotasDoMenu(granted: Set<string> | null, semLoja: boolean, loja: { atende_salao?: boolean | undefined } | null = null): RotaModulo[] {
  return ROTAS.filter(
    (r) => !r.ocultoNoMenu && podeVerRota(r, granted) && rotaDisponivelNaLoja(r, loja) && (!semLoja || ROTAS_SEM_LOJA.includes(r.caminho)),
  )
}

/** Estado aberto/fechado de cada seção do menu, por visitante (tolera storage bloqueado). */
function useGruposAbertos() {
  const [abertos, setAbertos] = useState<Record<string, boolean>>(() => {
    const padrao = Object.fromEntries(GRUPOS_NAV.map((g) => [g.id, g.abertoPadrao ?? false]))
    try {
      const salvo = localStorage.getItem('whaviso:nav-grupos')
      if (salvo) return { ...padrao, ...(JSON.parse(salvo) as Record<string, boolean>) }
    } catch {
      /* storage indisponivel: usa o padrao */
    }
    return padrao
  })
  function alternar(id: GrupoNav) {
    setAbertos((prev) => {
      const nova = { ...prev, [id]: !prev[id] }
      try {
        localStorage.setItem('whaviso:nav-grupos', JSON.stringify(nova))
      } catch {
        /* storage indisponivel: so nao persiste */
      }
      return nova
    })
  }
  return { abertos, alternar }
}

function ItemNav({ rota, onNavegar }: { rota: RotaModulo; onNavegar?: () => void }) {
  const Icone = rota.icone
  return (
    <NavLink
      to={`/${rota.caminho}`}
      onClick={onNavegar}
      className={({ isActive }) =>
        cn(
          'flex min-h-11 items-center gap-3 rounded-input px-3 py-2.5 font-medium',
          FOCO,
          isActive
            ? 'bg-cartao font-bold text-salvia inset-ring inset-ring-linha'
            : 'text-tinta hover:bg-linha/60',
        )
      }
    >
      <Icone className="size-5 flex-none" strokeWidth={1.75} aria-hidden />
      {rota.rotulo}
    </NavLink>
  )
}

/** Uma seção recolhível do menu lateral: cabeçalho (chevron + rótulo) + lista de itens.
 *  A seção da rota atual fica sempre aberta, para o usuário nunca "perder" onde está. */
function GrupoSecao({ id, rotulo, aberto, ativo, onAlternar, granted, semLoja }: { id: GrupoNav; rotulo: string; aberto: boolean; ativo: boolean; onAlternar: (id: GrupoNav) => void; granted: Set<string> | null; semLoja: boolean }) {
  const { lojaAtiva } = useTenant()
  const itens = rotasDoMenu(granted, semLoja, lojaAtiva).filter((r) => r.grupo === id)
  if (itens.length === 0) return null
  const expandido = aberto || ativo
  return (
    <div className="flex flex-col">
      {/* kit-excecao: cabeçalho de grupo do menu do AppShell */}
      <button
        type="button"
        onClick={() => onAlternar(id)}
        aria-expanded={expandido}
        className={cn(
          'flex min-h-9 items-center gap-1.5 rounded-input px-3 py-2 pointer-coarse:min-h-11 text-xs font-bold uppercase tracking-wider text-tinta-2 hover:bg-linha/60 hover:text-tinta',
          FOCO,
        )}
      >
        <ChevronRight className={cn('size-3.5 flex-none transition-transform', expandido && 'rotate-90')} strokeWidth={2.5} aria-hidden />
        {rotulo}
      </button>
      {expandido && (
        <nav aria-label={rotulo} className="flex flex-col gap-0.5 pb-1">
          {itens.map((r) => (
            <ItemNav key={r.caminho} rota={r} />
          ))}
        </nav>
      )}
    </div>
  )
}

/** Link para o console da plataforma. So aparece para quem tambem e operador (sonda cacheada). */
function LinkConsole({ onNavegar }: { onNavegar?: () => void }) {
  const { data } = useEhOperador()
  if (!data) return null
  return (
    <NavLink
      to="/plataforma"
      onClick={onNavegar}
      className={cn('flex min-h-11 items-center gap-3 rounded-input px-3 py-2.5 font-medium text-tinta hover:bg-linha/60', FOCO)}
    >
      <LayoutDashboard className="size-5 flex-none" strokeWidth={1.75} aria-hidden />
      Console
    </NavLink>
  )
}

function Sidebar({ onRecolher }: { onRecolher: () => void }) {
  const { abertos, alternar } = useGruposAbertos()
  const grupoAtivo = useGrupoAtivo()
  const granted = usePermissoesLojaAtiva()
  const semLoja = useSemLoja()
  // O conteudo rola num div interno; o `aside` fica sem corte horizontal para o puxador da borda
  // (whv-edge) poder vazar 6px e pintar a linha verde no hover, igual ao trilho recolhido.
  return (
    <aside className="sticky top-0 hidden h-dvh border-r border-linha bg-papel-2 md:flex">
      <div className="flex flex-1 flex-col overflow-y-auto px-3 py-4">
        <div className="flex items-center gap-2.5 px-2.5 pb-4 font-display text-xl font-bold">
          <span className="flex size-[30px] flex-none items-center justify-center rounded-input bg-salvia text-sobre-marca">
            <BellLogo className="size-5" />
          </span>
          Whaviso
        </div>
        <div className="flex flex-col gap-0.5">
          {GRUPOS_NAV.map((g) => (
            <GrupoSecao key={g.id} id={g.id} rotulo={g.rotulo} aberto={abertos[g.id] ?? false} ativo={grupoAtivo === g.id} onAlternar={alternar} granted={granted} semLoja={semLoja} />
          ))}
        </div>
        <div className="mt-auto flex flex-col gap-0.5">
          <LinkConsole />
          <BotaoSair />
        </div>
      </div>
      {/* Puxador de recolher: a borda direita inteira. Hover-intent no CSS (whv-edge): a cor so troca
          para verde depois de ~0,3s pousado; clicar em qualquer ponto recolhe. */}
      {/* kit-excecao: alça de borda do menu do AppShell (classe whv-edge) */}
      <button
        type="button"
        // Com o dedo não há hover: a alça vira um botão de 44 px sobre a borda, com a seta à vista.
        className={cn('whv-edge absolute right-[-6px] top-0 z-[16] h-full w-3.5 cursor-pointer pointer-coarse:right-[-22px] pointer-coarse:top-1 pointer-coarse:flex pointer-coarse:size-11 pointer-coarse:items-center pointer-coarse:justify-center', FOCO)}
        title="Recolher menu"
        aria-label="Ocultar menu lateral"
        onClick={onRecolher}
      >
        <span aria-hidden className="hidden size-6 items-center justify-center rounded-full border border-linha bg-cartao text-tinta-2 pointer-coarse:flex">
          <ChevronLeft className="size-4" />
        </span>
      </button>
    </aside>
  )
}

/** Lateral recolhida: um trilho fino (estilo Ubuntu) com o logo no topo e um icone por grupo.
 *  Passar o mouse num icone abre um balao com os subitens daquele grupo; ao sair do icone, o balao
 *  so fecha depois de uma carencia (CARENCIA_MS), cancelada se o mouse alcancar o balao ou a ponte
 *  invisivel ao lado, para o subitem seguir acessivel na diagonal, devagar ou rapido. A borda direita
 *  inteira e o puxador de expandir (hover-intent no CSS: a cor so troca depois de ~0,3s pousado). */
const CARENCIA_MS = 290
function RailColapsado({ onExpandir }: { onExpandir: () => void }) {
  const grupoAtivo = useGrupoAtivo()
  const { lojaAtiva } = useTenant()
  const granted = usePermissoesLojaAtiva()
  const semLoja = useSemLoja()
  const navegar = useNavigate()
  const [aberto, setAberto] = useState<GrupoNav | null>(null)
  const timer = useRef<number | null>(null)

  const cancelar = () => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current)
      timer.current = null
    }
  }
  const agendarFechar = () => {
    cancelar()
    timer.current = window.setTimeout(() => setAberto(null), CARENCIA_MS)
  }
  useEffect(() => cancelar, [])

  const grupos = GRUPOS_NAV.map((g) => ({
    ...g,
    itens: rotasDoMenu(granted, semLoja, lojaAtiva).filter((r) => r.grupo === g.id),
  })).filter((g) => g.itens.length > 0)

  return (
    <aside className="sticky top-0 hidden h-dvh flex-col items-center gap-1 overflow-visible border-r border-linha bg-papel-2 py-3 md:flex">
      <span className="mb-2.5 flex size-[30px] flex-none items-center justify-center rounded-input bg-salvia text-sobre-marca">
        <BellLogo className="size-5" />
      </span>
      {grupos.map((g) => {
        const Icone = g.icone
        const estaAberto = aberto === g.id
        const ehAtivo = grupoAtivo === g.id
        const primeiro = g.itens[0]
        return (
          <div
            key={g.id}
            className="relative"
            onMouseEnter={() => {
              cancelar()
              setAberto(g.id)
            }}
            onMouseLeave={agendarFechar}
            onFocus={() => {
              cancelar()
              setAberto(g.id)
            }}
            onBlur={agendarFechar}
          >
            {/* kit-excecao: ícone de grupo do menu do AppShell */}
            <button
              type="button"
              onClick={() => primeiro && navegar(`/${primeiro.caminho}`)}
              aria-label={g.rotulo}
              aria-haspopup="menu"
              aria-expanded={estaAberto}
              className={cn(
                'flex size-10 items-center justify-center rounded-card pointer-coarse:size-11',
                FOCO,
                ehAtivo
                  ? 'bg-cartao text-salvia inset-ring inset-ring-linha'
                  : 'text-tinta-2 hover:bg-linha/60 hover:text-tinta',
              )}
            >
              <Icone className="size-5" strokeWidth={1.75} aria-hidden />
            </button>
            <Card
              role="menu"
              aria-label={g.rotulo}
              data-aberto={estaAberto}
              className="whv-pop absolute left-[46px] top-[-8px] z-30 min-w-[184px] p-2 shadow-flutuante"
            >
              <p className="px-2 pb-1.5 pt-1 text-mini font-bold uppercase tracking-wider text-tinta-2">{g.rotulo}</p>
              {g.itens.map((r) => {
                const IconeItem = r.icone
                return (
                  <NavLink
                    key={r.caminho}
                    to={`/${r.caminho}`}
                    role="menuitem"
                    onClick={() => setAberto(null)}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-2.5 whitespace-nowrap rounded-input px-2 py-2 text-miudo font-medium pointer-coarse:min-h-11',
                        FOCO,
                        isActive ? 'bg-salvia-claro font-bold text-salvia' : 'text-tinta hover:bg-linha/60',
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <IconeItem className={cn('size-4 flex-none', isActive ? 'text-salvia' : 'text-tinta-2')} strokeWidth={1.75} aria-hidden />
                        {r.rotulo}
                      </>
                    )}
                  </NavLink>
                )
              })}
            </Card>
          </div>
        )
      })}
      {/* kit-excecao: alça de borda do menu do AppShell (classe whv-edge) */}
      <button
        type="button"
        // Com o dedo não há hover: a alça vira um botão de 44 px sobre a borda, com a seta à vista.
        className={cn('whv-edge absolute right-[-6px] top-0 z-[16] h-full w-3.5 cursor-pointer pointer-coarse:right-[-22px] pointer-coarse:top-1 pointer-coarse:flex pointer-coarse:size-11 pointer-coarse:items-center pointer-coarse:justify-center', FOCO)}
        title="Expandir menu"
        aria-label="Mostrar menu lateral"
        onClick={onExpandir}
      >
        <span aria-hidden className="hidden size-6 items-center justify-center rounded-full border border-linha bg-cartao text-tinta-2 pointer-coarse:flex">
          <ChevronRight className="size-4" />
        </span>
      </button>
    </aside>
  )
}

function EstadoAoVivo() {
  const estado = useEstadoRealtime()
  // Sem loja nao ha o que acompanhar ao vivo: "Offline" so assustaria quem acabou de entrar.
  if (useSemLoja()) return null
  const rotulo = { ao_vivo: 'Ao vivo', conectando: 'Conectando', reconectando: 'Reconectando', desligado: 'Offline' }[estado]
  const ok = estado === 'ao_vivo'
  return (
    <span
      role="status"
      className="inline-flex min-h-9 items-center gap-2 rounded-pill border border-linha bg-cartao px-3 py-1.5 text-miudo text-tinta-2"
    >
      <span className={cn('size-2 rounded-full', ok ? 'bg-folha ring-3 ring-folha/18' : 'bg-ambar ring-3 ring-ambar/20')} aria-hidden />
      <span className="max-md:sr-only">{rotulo}</span>
    </span>
  )
}

function BarraInferior() {
  const [aberto, setAberto] = useState(false)
  const { pathname } = useLocation()
  const granted = usePermissoesLojaAtiva()
  const semLoja = useSemLoja()
  const { lojaAtiva } = useTenant()
  const visiveis = rotasDoMenu(granted, semLoja, lojaAtiva)
  const fixas = visiveis.filter((r) => r.fixoNoMobile).slice(0, 4)
  const resto = visiveis.filter((r) => !fixas.includes(r))
  const restoAtivo = resto.some((r) => pathname.startsWith(`/${r.caminho}`))
  const folha = useRef<HTMLDialogElement>(null)
  // Folha "Mais": uma secao por tema, sempre recolhida ao abrir. Nada abre sozinho: o toque no tema
  // abre, o toque seguinte fecha. O tema da tela atual só ganha destaque na cor (kenji/cida-r5).
  const [secaoAberta, setSecaoAberta] = useState<GrupoNav | null>(null)

  // <dialog> nativo: prende o foco, fecha no Esc (e no gesto de voltar) e devolve o foco ao "Mais".
  useEffect(() => {
    const el = folha.current
    if (!el) return
    if (aberto && !el.open) el.showModal()
    else if (!aberto && el.open) el.close()
  }, [aberto])

  // A folha é só do celular: ao alargar a tela (tablet em pé para deitado) ela fecha, senão a janela
  // sumiria por CSS e deixaria a página travada.
  useEffect(() => {
    if (!aberto) return
    const larga = window.matchMedia?.('(min-width: 768px)')
    const aoMudar = () => larga?.matches && setAberto(false)
    larga?.addEventListener('change', aoMudar)
    return () => larga?.removeEventListener('change', aoMudar)
  }, [aberto])

  const itemBase = cn('relative flex min-h-11 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-medium', FOCO)

  return (
    <>
      {/* kit-excecao: folha do menu do AppShell presa ao rodapé, Dialog é centrado */}
      <dialog
        ref={folha}
        aria-label="Mais áreas"
        // Os eventos do aviso "Sair da conta?" (outra janela, aninhada) sobem até aqui: só valem os da folha.
        onClose={(e) => e.target === e.currentTarget && setAberto(false)}
        // O miolo cobre a folha inteira: clique no próprio <dialog> só pode ser no fundo escurecido.
        onClick={(e) => e.target === e.currentTarget && setAberto(false)}
        className="animate-sheet m-0 mt-auto max-h-[80dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-card border-0 border-t border-linha bg-papel p-0 text-tinta backdrop:overflow-hidden backdrop:overscroll-contain backdrop:bg-tinta/30 md:hidden"
      >
        {aberto && (
          <div className="pb-[calc(env(safe-area-inset-bottom)+16px)] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pt-2">
            <div className="flex justify-end">
              <BotaoIcone rotulo="Fechar menu" onClick={() => setAberto(false)} className="-mr-2">
                <X className="size-5" strokeWidth={1.75} aria-hidden />
              </BotaoIcone>
            </div>
            {GRUPOS_NAV.map((g) => {
              const itens = resto.filter((r) => r.grupo === g.id)
              if (itens.length === 0) return null
              const expandido = secaoAberta === g.id
              const temaAtual = itens.some((r) => pathname.startsWith(`/${r.caminho}`))
              return (
                <nav key={g.id} aria-label={g.rotulo} className="mb-1 flex flex-col gap-0.5">
                  {/* kit-excecao: cabeçalho de grupo do menu do AppShell */}
                  <button
                    type="button"
                    aria-expanded={expandido}
                    onClick={() => setSecaoAberta(secaoAberta === g.id ? null : g.id)}
                    className={cn('flex min-h-11 items-center gap-1.5 px-3 text-xs font-bold uppercase tracking-wider', temaAtual ? 'text-salvia' : 'text-tinta-2', FOCO)}
                  >
                    <ChevronRight className={cn('size-3.5 flex-none transition-transform', expandido && 'rotate-90')} strokeWidth={2.5} aria-hidden />
                    {g.rotulo}
                  </button>
                  {expandido && itens.map((r) => <ItemNav key={r.caminho} rota={r} onNavegar={() => setAberto(false)} />)}
                </nav>
              )
            })}
            <LinkConsole onNavegar={() => setAberto(false)} />
            <BotaoSair className="mt-2 w-full rounded-none border-t border-linha pt-3" />
          </div>
        )}
      </dialog>
      <nav
        aria-label="Navegação principal"
        className="fixed inset-x-0 bottom-0 z-30 flex h-[calc(4rem+env(safe-area-inset-bottom))] border-t border-linha bg-papel/95 pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] backdrop-blur md:hidden"
      >
        {fixas.map((r) => {
          const Icone = r.icone
          return (
            <NavLink key={r.caminho} to={`/${r.caminho}`} className={({ isActive }) => cn(itemBase, isActive ? 'font-bold text-salvia' : 'text-tinta-2')}>
              {({ isActive }) => (
                <>
                  {isActive && <span className="absolute top-0 h-[3px] w-7 rounded-b-pill bg-salvia" aria-hidden />}
                  <Icone className="size-5" strokeWidth={1.75} aria-hidden />
                  {r.rotulo}
                </>
              )}
            </NavLink>
          )
        })}
        {/* kit-excecao: item "Mais" da barra inferior do AppShell */}
        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={aberto}
          onClick={() => { setSecaoAberta(null); setAberto(true) }}
          className={cn(itemBase, restoAtivo ? 'font-bold text-salvia' : 'text-tinta-2')}
        >
          <MoreHorizontal className="size-5" strokeWidth={1.75} aria-hidden />
          Mais
        </button>
      </nav>
    </>
  )
}

/** Guia de loja nova: enquanto faltar passo, um aviso no topo leva direto à tela do próximo passo que
 *  o cargo faz (a aba certa vem de INFO_ETAPA). Quem não gere a loja (403) nunca vê nem consulta. */
function AvisoPrimeirosPassos() {
  const { pathname } = useLocation()
  const granted = usePermissoesLojaAtiva()
  const { data } = useOnboarding({ enabled: granted?.has('loja:gerir') ?? false })
  if (!data || data.completo || pathname.startsWith('/onboarding') || !granted) return null
  // Só o passo que o cargo faz: o gerente não vê o passo que é do dono.
  const proxima = proximaEtapaDoCargo(data.etapas, (p) => granted.has(p))
  if (!proxima) return null
  const info = INFO_ETAPA[proxima.chave]
  return (
    // No celular a faixa cabe numa linha só (antes ocupava um quarto da tela em todas as telas).
    <Card className="mb-3 flex items-center gap-2 bg-salvia-claro/60 p-2 sm:mb-4 sm:flex-wrap sm:gap-3 sm:p-3.5">
      <Rocket className="size-5 flex-none text-salvia" strokeWidth={1.75} aria-hidden />
      <p className="min-w-0 flex-1 text-sm text-tinta">
        <span className="hidden font-semibold sm:inline">Falta pouco para abrir a sua loja.{' '}</span>
        <span className="font-semibold sm:font-normal">{data.concluidas} de {data.total} passos</span>
        <span className="hidden sm:inline"> obrigatórios feitos. Próximo: {info.titulo.toLowerCase()}.</span>
      </p>
      <LinkTexto para="/onboarding" className="hidden min-h-11 flex-none text-sm sm:inline-flex">
        Ver todos
      </LinkTexto>
      <LinkBotao para={info.destino} tamanho="sm" className="min-h-11 flex-none gap-1.5 text-sm font-medium sm:px-4">
        {info.acao}
        <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
      </LinkBotao>
    </Card>
  )
}

function ConteudoComLoja() {
  const { status, lojaAtiva, lojas, erro, recarregar, lojaSemeada, perdeuAcesso } = useTenant()
  const { pathname, state } = useLocation()
  const navegar = useNavigate()
  const granted = usePermissoesLojaAtiva()
  const operador = useEhOperador()

  // Cargo sem acesso a Pedidos (ex.: financeiro) nao pode cair numa tela que responde 403:
  // a ENTRADA (login ou "/") leva para a primeira area que o cargo abre. Quem digita /pedidos a mao
  // ve "Sem permissao" (RotaGuardada), nunca um redirecionamento mudo.
  const entrada = (state as Record<string, unknown> | null)?.[ENTRADA_ESTADO] === true
  useEffect(() => {
    if (!entrada || !granted || pathname !== ROTA_INICIAL || granted.has('pedidos:ver')) return
    const primeira = rotasDoMenu(granted, false)[0]
    if (primeira) navegar(`/${primeira.caminho}`, { replace: true })
  }, [entrada, granted, pathname, navegar])

  // Loja salva semeia o x-loja-id: monta a pagina ja, em paralelo com /lojas.
  if (status === 'carregando' && lojaSemeada) return <Outlet />
  if (status === 'carregando') {
    return (
      <div aria-busy="true" aria-label="Carregando" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Card key={i} className="grid gap-3.5">
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-4" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-14" />
          </Card>
        ))}
      </div>
    )
  }
  if (status === 'erro') {
    return <ErrorState aoTentarDeNovo={recarregar} descricao={erro instanceof Error ? erro.message : undefined} />
  }
  if (!lojaAtiva || lojas.length === 0) {
    // A tela de Lojas gere o proprio estado "sem loja" (cadastro da 1a loja, com o modal). As demais
    // telas exigem loja: mostram o vazio e levam o dono para /lojas com o cadastro ja aberto.
    if (pathname === '/lojas' || pathname.startsWith('/lojas/')) return <Outlet />
    // Equipe da plataforma sem loja não tem restaurante para cadastrar: o console é a casa dela
    // (helena-r9-001). Quem já teve loja e perdeu o acesso segue para o aviso abaixo.
    if (!perdeuAcesso) {
      if (operador.isPending) return <div aria-busy="true" aria-label="Carregando"><Skeleton className="h-24" /></div>
      if (operador.data === true) return <Navigate to="/plataforma" replace />
    }
    // Quem já teve loja e perdeu o acesso: diz o que houve, em vez de empurrar "Criar loja".
    if (perdeuAcesso) {
      return (
        <EmptyState
          icone={<Store className="size-8" strokeWidth={1.75} aria-hidden />}
          titulo="Você não tem mais acesso a esta loja"
          descricao="O dono da loja removeu o seu acesso. Peça um novo convite a ele. Se quiser abrir uma loja própria, crie uma abaixo."
          acao={
            <Button type="button" variante="secondary" onClick={() => navegar('/lojas?novo=1')}>
              <Plus className="size-4" aria-hidden />
              Criar loja própria
            </Button>
          }
        />
      )
    }
    return (
      <EmptyState
        icone={<Store className="size-8" strokeWidth={1.75} aria-hidden />}
        titulo="Nenhuma loja definida"
        acao={
          <Button type="button" onClick={() => navegar('/lojas?novo=1')}>
            <Plus className="size-4" aria-hidden />
            Criar loja
          </Button>
        }
      />
    )
  }
  return (
    <>
      <AvisoPrimeirosPassos />
      <Outlet />
    </>
  )
}

/** Preferencia por-visitante da barra lateral (so conveniencia visual; tolera storage bloqueado). */
function useLateralAberta() {
  const [aberta, setAberta] = useState(() => {
    try {
      return localStorage.getItem('whaviso:lateral') !== 'fechada'
    } catch {
      return true
    }
  })
  function alternar() {
    setAberta((v) => {
      const nova = !v
      try {
        localStorage.setItem('whaviso:lateral', nova ? 'aberta' : 'fechada')
      } catch {
        /* storage indisponivel: so nao persiste */
      }
      return nova
    })
  }
  return { aberta, alternar }
}

export function AppShell() {
  const lateral = useLateralAberta()
  useTituloDaAba()
  const granted = usePermissoesLojaAtiva()
  const { lojaAtiva } = useTenant()
  const semLoja = useSemLoja()
  return (
    <GuiaProvider telas={granted ? rotasDoMenu(granted, semLoja, lojaAtiva) : []} pode={(p) => granted?.has(p) ?? false}>
    <div className={cn('grid min-h-dvh', lateral.aberta ? 'md:grid-cols-[248px_1fr]' : 'md:grid-cols-[60px_1fr]')}>
      <PularConteudo />
      {lateral.aberta ? <Sidebar onRecolher={lateral.alternar} /> : <RailColapsado onExpandir={lateral.alternar} />}
      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-20 flex h-[60px] items-center gap-3 border-b border-linha bg-papel/90 px-4 backdrop-blur md:px-6">
          {/* Marca e os controles da lateral (recolher/expandir) vivem na propria lateral: aberta, no
              cabecalho da sidebar; recolhida, no logo do trilho e no puxador da borda direita. */}
          <div className="min-w-0 max-md:flex-1">
            <SeletorLoja />
          </div>
          <span className="flex-1 max-md:hidden" />
          {!semLoja && <BotaoGuia />}
          <EstadoAoVivo />
        </header>
        {/* Conteudo ocupa ~90% da largura util, com ~5% de respiro de cada lado no desktop
            (no mobile mantem a goteira de 16px). As margens iguais ja centralizam. */}
        <main id={ID_CONTEUDO} tabIndex={-1} className="w-full px-4 pb-[calc(96px+env(safe-area-inset-bottom))] pt-5 focus:outline-none md:px-8 lg:px-10 xl:px-14 md:pb-12 md:pt-7">
          <ConteudoComLoja />
        </main>
      </div>
      <BarraInferior />
    </div>
    </GuiaProvider>
  )
}
