// OperadorShell: layout do console interno da equipe Whaviso (operador da plataforma).
// Diferente do AppShell: NAO tem seletor de loja, nao exige loja ativa e nao envia x-loja-id
// (as telas usam apiClient semLoja). A guarda RequireOperador decide quem entra; a seguranca
// real e a autorizacao por rota na api. Nav fixa: Painel, Usuários, Cobranca, Planos, Funil, Acessos.
import { useEffect } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { Store } from 'lucide-react'
import { BotaoSair } from './BotaoSair'
import { BellLogo, cn } from '@/shared/ui'
import { ROTA_INICIAL } from '../rotas'
import { useDecisaoAcesso } from '../sonda_acesso'
import { usePermissoesOperador } from '../sonda_operador'
import { chaveDoItemConsole, NAV_OPERADOR, type ItemOperador } from '../rotas_console'
import { AlertasConsole } from './AlertasConsole'
import { tituloDaAba } from '../titulo_aba'
import { MenuConsoleMovel } from './MenuConsoleMovel'
import { ID_CONTEUDO, PularConteudo } from '@/shared/ui/PularConteudo'

const FOCO = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-salvia'
const PILULA = cn('inline-flex min-h-11 flex-none items-center whitespace-nowrap rounded-pill border px-3.5 text-sm font-medium', FOCO)

/** Itens que o cargo abre. Sem a grade ainda (carregando), mostra todos: a api barra o resto. */
function useItensNav(): readonly ItemOperador[] {
  const permissoes = usePermissoesOperador()
  if (!permissoes) return NAV_OPERADOR
  return NAV_OPERADOR.filter((i) => permissoes.has(chaveDoItemConsole(i)))
}

function ItemNav({ item }: { item: ItemOperador }) {
  const Icone = item.icone
  return (
    <NavLink
      to={`/plataforma/${item.caminho}`}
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
      {item.rotulo}
    </NavLink>
  )
}

/** "Ver loja": aparece para quem pode entrar no painel da loja (ativo na allowlist), mesmo que ainda
 *  nao tenha loja criada (cai no onboarding de criar a primeira loja). Operador puro, sem acesso de
 *  loja, nao ve: o guard RequireAcessoApp o mandaria de volta ao console. Espelha o LinkConsole do
 *  AppShell, que aparece para quem pode entrar no console. */
function usePodeVerLoja(): boolean {
  const decisao = useDecisaoAcesso()
  return decisao.estado === 'ok' && decisao.ativo
}

function LinkVerLoja({ className }: { className?: string }) {
  return (
    <NavLink to={ROTA_INICIAL} className={cn('flex min-h-11 items-center gap-3 rounded-input px-3 py-2.5 font-medium text-tinta hover:bg-linha/60', FOCO, className)}>
      <Store className="size-5 flex-none" strokeWidth={1.75} aria-hidden />
      Ver loja
    </NavLink>
  )
}

function Sidebar() {
  const podeVerLoja = usePodeVerLoja()
  const itens = useItensNav()
  return (
    <aside className="sticky top-0 hidden h-dvh flex-col overflow-y-auto border-r border-linha bg-papel-2 px-3 py-4 md:flex">
      <div className="flex items-center gap-2.5 px-2.5 pb-4 font-display text-xl font-bold">
        <span className="flex size-[30px] items-center justify-center rounded-input bg-salvia text-sobre-marca">
          <BellLogo className="size-5" />
        </span>
        Whaviso
      </div>
      <p className="px-3 pb-1.5 text-xs font-bold uppercase tracking-wider text-tinta-2">Plataforma</p>
      <nav aria-label="Console do operador" className="flex flex-col gap-0.5">
        {itens.map((item) => (
          <ItemNav key={item.caminho} item={item} />
        ))}
      </nav>
      {podeVerLoja && <LinkVerLoja className="mt-auto" />}
      <BotaoSair className={podeVerLoja ? undefined : 'mt-auto'} />
    </aside>
  )
}

export function OperadorShell() {
  const podeVerLoja = usePodeVerLoja()
  const itens = useItensNav()
  const { pathname } = useLocation()
  useEffect(() => {
    document.title = tituloDaAba(pathname, null)
  }, [pathname])
  return (
    <div className="grid min-h-dvh md:grid-cols-[248px_1fr]">
      <PularConteudo />
      <Sidebar />
      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-20 flex h-[60px] items-center gap-3 border-b border-linha bg-papel/90 px-4 backdrop-blur md:px-6">
          <span className="font-display text-sm font-bold text-tinta-2">Console</span>
          <span className="flex-1" />
        </header>
        {/* Mobile: nav horizontal rolavel (sem barra inferior; console e desktop-first). */}
        <MenuConsoleMovel>
          {itens.map((item) => (
            <NavLink
              key={item.caminho}
              to={`/plataforma/${item.caminho}`}
              className={({ isActive }) =>
                cn(PILULA, isActive ? 'border-salvia bg-cartao text-salvia' : 'border-linha text-tinta-2')
              }
            >
              {item.rotulo}
            </NavLink>
          ))}
          {podeVerLoja && (
            <NavLink to={ROTA_INICIAL} className={cn(PILULA, 'border-linha text-tinta-2')}>
              Ver loja
            </NavLink>
          )}
          <BotaoSair className="min-h-11 shrink-0" />
        </MenuConsoleMovel>
        <AlertasConsole />
        <main id={ID_CONTEUDO} tabIndex={-1} className="w-full px-4 pb-12 pt-5 focus:outline-none md:px-8 lg:px-10 xl:px-14 md:pt-7">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
