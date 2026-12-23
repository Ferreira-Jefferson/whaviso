// Router do shell: rotas protegidas vem do registry (app/rotas.ts), 1 entrada por modulo.
import { lazy } from 'react'
import { Navigate, type RouteObject } from 'react-router'
import { ComSuspense } from './ComSuspense'
import { AppShell } from './layouts/AppShell'
import { OperadorShell } from './layouts/OperadorShell'
import { LegalLayout } from './layouts/LegalLayout'
import { AppError } from './AppError'
import { RedirectSeLogado, RequireAcessoApp, RequireAuth, RequireOperador } from './guards'
import { ROTAS } from './rotas'
import { RotaConsoleGuardada } from './RotaConsoleGuardada'
import { RotaGuardada } from './RotaGuardada'
import { PaginaSlot } from './pages/PaginaSlot'
import Entrar from './pages/Entrar'
import NotFound from './NotFound'

// Console do operador da plataforma (equipe Whaviso): shell proprio, sem loja ativa.
const PlataformaPainel = lazy(() => import('@/modules/plataforma_painel'))
const PlataformaUsuarios = lazy(() => import('@/modules/plataforma_usuarios'))
const PlataformaNumeros = lazy(() => import('@/modules/plataforma_numeros'))
const PlataformaTemplates = lazy(() => import('@/modules/plataforma_templates'))
const PlataformaSuporte = lazy(() => import('@/modules/plataforma_suporte'))
const PlataformaCobranca = lazy(() => import('@/modules/plataforma_cobranca'))
const PlataformaPlanos = lazy(() => import('@/modules/plataforma_cobranca').then((m) => ({ default: m.PlanosPage })))
const PlataformaFunil = lazy(() => import('@/modules/plataforma_funil'))
const PlataformaAcessos = lazy(() => import('@/modules/acessos'))
const PlataformaAcessosLogin = lazy(() => import('@/modules/acessos_login'))
const PlataformaLgpd = lazy(() => import('@/modules/plataforma_lgpd'))
const MotoboyPublico = lazy(() => import('@/modules/motoboys_conta').then((m) => ({ default: m.MotoboyPublico })))
const AceitarConvite = lazy(() => import('@/modules/equipe').then((m) => ({ default: m.AceitarConvite })))
const PlataformaEvals = lazy(() => import('@/modules/plataforma_evals'))
const PlataformaConfiguracoes = lazy(() => import('@/modules/plataforma_configuracoes'))
// Catálogo da biblioteca: só em desenvolvimento. No build, DEV vira false e o import sai do bundle.
const Kit = import.meta.env.DEV ? lazy(() => import('./kit/Kit')) : null
// Paginas publicas de compliance ja em producao (politica e termos): seguem servidas pelo
// modulo legado ate o FR de compliance reassumir. Unica dependencia de modules/** do shell.
import { Landing } from '@/modules/landing'
import { PoliticaPrivacidadePage, TermosUsoPage, ExclusaoDadosPage } from '@/modules/legal'

export const rotas: RouteObject[] = [
  {
    element: <ComSuspense />,
    errorElement: <AppError />,
    children: [
      {
        path: '/',
        element: (
          <RedirectSeLogado>
            <Landing />
          </RedirectSeLogado>
        ),
      },
      {
        path: '/entrar',
        element: (
          <RedirectSeLogado>
            <Entrar />
          </RedirectSeLogado>
        ),
      },
      // Quem digita /acessos (o nome do menu) cai em /equipe, onde a tela vive.
      { path: '/acessos', element: <Navigate to="/equipe" replace /> },
      // Nomes que o dono digita à mão para telas com outro caminho.
      { path: '/agenda', element: <Navigate to="/agendamento" replace /> },
      // O menu chama a tela de "Primeiros passos": quem digita esse nome cai em /onboarding.
      { path: '/primeiros-passos', element: <Navigate to="/onboarding" replace /> },
      // O menu chama a tela de "Entregas": quem digita /entregas cai em /despacho.
      { path: '/entregas', element: <Navigate to="/despacho" replace /> },
      { path: '/convite/:token', element: <AceitarConvite /> },
      // Página só de leitura do motoboy: o link é o acesso, sem login.
      { path: '/motoboy/:token', element: <MotoboyPublico /> },
      {
        element: <LegalLayout />,
        children: [
          { path: '/politica-de-privacidade', element: <PoliticaPrivacidadePage /> },
          { path: '/termos-de-uso', element: <TermosUsoPage /> },
          { path: '/exclusao-de-dados', element: <ExclusaoDadosPage /> },
        ],
      },
      {
        element: (
          <RequireAuth>
            <RequireAcessoApp>
              <AppShell />
            </RequireAcessoApp>
          </RequireAuth>
        ),
        children: ROTAS.map((r) => {
          const Pagina = r.pagina
          return { path: r.caminho, element: <RotaGuardada rota={r}>{Pagina ? <Pagina /> : <PaginaSlot rota={r} />}</RotaGuardada> }
        }),
      },
      {
        element: (
          <RequireAuth>
            <RequireOperador>
              <OperadorShell />
            </RequireOperador>
          </RequireAuth>
        ),
        children: [
          { path: '/plataforma', element: <Navigate to="/plataforma/painel" replace /> },
          { path: '/plataforma/painel', element: <RotaConsoleGuardada caminho="painel"><PlataformaPainel /></RotaConsoleGuardada> },
          { path: '/plataforma/usuarios', element: <RotaConsoleGuardada caminho="usuarios"><PlataformaUsuarios /></RotaConsoleGuardada> },
          { path: '/plataforma/numeros', element: <RotaConsoleGuardada caminho="numeros"><PlataformaNumeros /></RotaConsoleGuardada> },
          { path: '/plataforma/templates', element: <RotaConsoleGuardada caminho="templates"><PlataformaTemplates /></RotaConsoleGuardada> },
          { path: '/plataforma/suporte', element: <RotaConsoleGuardada caminho="suporte"><PlataformaSuporte /></RotaConsoleGuardada> },
          { path: '/plataforma/cobranca', element: <RotaConsoleGuardada caminho="cobranca"><PlataformaCobranca /></RotaConsoleGuardada> },
          { path: '/plataforma/planos', element: <RotaConsoleGuardada caminho="planos"><PlataformaPlanos /></RotaConsoleGuardada> },
          { path: '/plataforma/funil', element: <RotaConsoleGuardada caminho="funil"><PlataformaFunil /></RotaConsoleGuardada> },
          { path: '/plataforma/acessos', element: <RotaConsoleGuardada caminho="acessos"><PlataformaAcessos /></RotaConsoleGuardada> },
          { path: '/plataforma/acessos-login', element: <RotaConsoleGuardada caminho="acessos-login"><PlataformaAcessosLogin /></RotaConsoleGuardada> },
          { path: '/plataforma/lgpd', element: <RotaConsoleGuardada caminho="lgpd"><PlataformaLgpd /></RotaConsoleGuardada> },
          { path: '/plataforma/evals', element: <RotaConsoleGuardada caminho="evals"><PlataformaEvals /></RotaConsoleGuardada> },
          { path: '/plataforma/configuracoes', element: <RotaConsoleGuardada caminho="configuracoes"><PlataformaConfiguracoes /></RotaConsoleGuardada> },
        ],
      },
      ...(Kit ? [{ path: '/_kit', element: <Kit /> }] : []),
      { path: '*', element: <NotFound /> },
    ],
  },
]

