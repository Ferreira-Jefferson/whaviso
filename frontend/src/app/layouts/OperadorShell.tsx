// OperadorShell: layout do console interno da equipe Whaviso (operador da plataforma).
// Diferente do AppShell: NAO tem seletor de loja, nao exige loja ativa e nao envia x-loja-id
// (as telas usam apiClient semLoja). A guarda RequireOperador decide quem entra; a seguranca
// real e a autorizacao por rota na api. Nav fixa: Painel, Usuários, Cobranca, Planos, Funil, Acessos.
import { NavLink, Outlet } from 'react-router'
import { BarChart3, FlaskConical, Filter, KeyRound, LifeBuoy, MessageSquareText, Package, UserX, Settings, ShieldCheck, Smartphone, Store, Users, Wallet, type LucideIcon } from 'lucide-react'
import { BotaoSair } from './BotaoSair'
import { BellLogo, cn } from '@/shared/ui'
import { ROTA_INICIAL } from '../rotas'
import { useDecisaoAcesso } from '../sonda_acesso'
import { usePermissoesOperador } from '../sonda_operador'

const FOCO = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-salvia'

interface ItemOperador {
  caminho: string
  rotulo: string
  icone: LucideIcon
  /** Permissao do console que a api exige para a tela. Sem ela, o item aparece sempre. */
  permissao?: string
}

const NAV_OPERADOR: readonly ItemOperador[] = [
  { caminho: 'painel', rotulo: 'Painel', icone: BarChart3, permissao: 'painel:ver' },
  { caminho: 'usuarios', rotulo: 'Usuários', icone: Users, permissao: 'usuarios_plataforma:ver' },
  // Gestao de numeros de WhatsApp de qualquer loja (suporte); a api responde 403 a quem nao tem
  // numeros_plataforma:ver/:gerir.
  { caminho: 'numeros', rotulo: 'Números', icone: Smartphone, permissao: 'numeros_plataforma:ver' },
  // Templates de campanha que a Meta aprovou (a loja os escolhe ao criar a campanha).
  { caminho: 'templates', rotulo: 'Templates', icone: MessageSquareText, permissao: 'numeros_plataforma:ver' },
  // Suporte: chamados de todas as lojas + visualizador read-only de conversas sob consentimento; a api
  // responde 403 a quem nao tem suporte_plataforma:ver/:atender.
  { caminho: 'suporte', rotulo: 'Suporte', icone: LifeBuoy, permissao: 'suporte_plataforma:ver' },
  { caminho: 'cobranca', rotulo: 'Cobrança', icone: Wallet, permissao: 'cobranca:ver' },
  // Catalogo de planos: so quem gere (a api responde 403 a planos:gerir).
  { caminho: 'planos', rotulo: 'Planos', icone: Package, permissao: 'planos:gerir' },
  { caminho: 'funil', rotulo: 'Funil', icone: Filter, permissao: 'funil:ver' },
  // So admin acessa (a api responde 403 aos demais; a tela mostra acesso restrito).
  { caminho: 'acessos', rotulo: 'Acessos', icone: ShieldCheck, permissao: 'acessos:gerir' },
  // Allowlist de login (quem pode entrar/criar conta); guardada por acessos_login:gerir na api (so admin por padrao).
  { caminho: 'acessos-login', rotulo: 'Logins', icone: KeyRound, permissao: 'acessos_login:gerir' },
  // LGPD: anonimizar cliente a pedido do titular; guardada por lgpd:anonimizar na api.
  { caminho: 'lgpd', rotulo: 'LGPD', icone: UserX, permissao: 'lgpd:anonimizar' },
  // Central de Evals: mede a LLM e o RAG do atendente (so operador; a api responde 403 aos demais).
  { caminho: 'evals', rotulo: 'Evals', icone: FlaskConical, permissao: 'evals:ver' },
  // Credenciais/segredos da plataforma (Asaas, numero oficial, e-mail, pool de IA); a api responde
  // 403 a quem nao tem chaves_api:gerir.
  { caminho: 'configuracoes', rotulo: 'Configurações', icone: Settings, permissao: 'chaves_api:gerir' },
]

/** Itens que o cargo abre. Sem a grade ainda (carregando), mostra todos: a api barra o resto. */
function useItensNav(): readonly ItemOperador[] {
  const permissoes = usePermissoesOperador()
  if (!permissoes) return NAV_OPERADOR
  return NAV_OPERADOR.filter((i) => !i.permissao || permissoes.has(i.permissao))
}

function ItemNav({ item }: { item: ItemOperador }) {
  const Icone = item.icone
  return (
    <NavLink
      to={`/plataforma/${item.caminho}`}
      className={({ isActive }) =>
        cn(
          'flex min-h-11 items-center gap-3 rounded-[10px] px-3 py-2.5 font-medium',
          FOCO,
          isActive
            ? 'bg-cartao font-bold text-salvia shadow-[inset_0_0_0_1px_var(--color-linha)]'
            : 'text-tinta hover:bg-black/5',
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
    <NavLink to={ROTA_INICIAL} className={cn('flex min-h-11 items-center gap-3 rounded-[10px] px-3 py-2.5 font-medium text-tinta hover:bg-black/5', FOCO, className)}>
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
        <span className="flex size-[30px] items-center justify-center rounded-[9px] bg-salvia text-sobre-marca">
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
  return (
    <div className="grid min-h-dvh md:grid-cols-[248px_1fr]">
      <Sidebar />
      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-20 flex h-[60px] items-center gap-3 border-b border-linha bg-papel/90 px-4 backdrop-blur md:px-6">
          <span className="font-display text-sm font-bold text-tinta-2">Console</span>
          <span className="flex-1" />
        </header>
        {/* Mobile: nav horizontal rolavel (sem barra inferior; console e desktop-first). */}
        <nav
          aria-label="Console do operador"
          className="sticky top-[60px] z-10 flex gap-1 overflow-x-auto border-b border-linha bg-papel/95 px-4 py-2 backdrop-blur md:hidden"
        >
          {itens.map((item) => (
            <NavLink
              key={item.caminho}
              to={`/plataforma/${item.caminho}`}
              className={({ isActive }) =>
                cn('whitespace-nowrap rounded-pill border px-3 py-1.5 text-sm font-medium', FOCO, isActive ? 'border-salvia bg-cartao text-salvia' : 'border-linha text-tinta-2')
              }
            >
              {item.rotulo}
            </NavLink>
          ))}
          {podeVerLoja && (
            <NavLink to={ROTA_INICIAL} className={cn('whitespace-nowrap rounded-pill border border-linha px-3 py-1.5 text-sm font-medium text-tinta-2', FOCO)}>
              Ver loja
            </NavLink>
          )}
          <BotaoSair className="shrink-0" />
        </nav>
        <main className="w-full px-4 pb-12 pt-5 md:px-[5%] md:pt-7">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
