// Registry de rotas do painel: 1 entrada por modulo (espelha routes.ts do backend).
// Cada FR-* troca `pagina` pelo seu slice: `pagina: lazy(() => import('@/modules/pedidos'))`.
// Enquanto o modulo nao existe, a rota mostra o slot vazio do shell. Nav (sidebar e bottom
// bar) e rotas saem DAQUI: adicionar um modulo = 1 linha.
import { chaveDoEndpoint, type ChavePermissao, type EndpointComPermissao } from '@/shared/permissoes'
import { lazy, type ComponentType, type LazyExoticComponent } from 'react'
import {
  BarChart3,
  Bike,
  Bot,
  Boxes,
  CalendarDays,
  ChefHat,
  ClipboardList,
  Contact,
  FileBarChart,
  FileText,
  Gift,
  HandCoins,
  LayoutGrid,
  LifeBuoy,
  Link2,
  Megaphone,
  MessageCircle,
  QrCode,
  Receipt,
  ReceiptText,
  Rocket,
  Settings,
  Star,
  Store,
  TicketPercent,
  UtensilsCrossed,
  UserPlus,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react'

export type GrupoNav = 'operacao' | 'cardapio' | 'clientes' | 'analise' | 'financeiro' | 'config'

export interface RotaModulo {
  /** Segmento unico da URL, minusculo (ex.: 'pedidos' -> /pedidos). */
  caminho: string
  rotulo: string
  descricao: string
  icone: LucideIcon
  grupo: GrupoNav
  /** Aparece na barra inferior do mobile (maximo 4; o resto vai em "Mais"). */
  fixoNoMobile?: boolean
  /** Fica fora do menu lateral e da barra mobile, mas segue roteavel. */
  ocultoNoMenu?: boolean
  /** Permissao de loja (chave ':ver') que libera o item no menu. Ausente = sempre visivel. Isto so
   *  ADAPTA o menu ao papel; o servidor continua decidindo o acesso real (nega com 403). So mapeia
   *  rota com chave ':ver' dedicada e inequivoca; na duvida, deixa sem (seguro, apenas aparece). */
  permissao?: ChavePermissao | typeof PERMISSAO_DONO
  /** Leitura principal da tela. A chave de permissão vem do mapa gerado da api (`chaveDaRota`): não digite a chave à mão. */
  endpoint?: EndpointComPermissao
  /** Libera o item quando o usuário tem QUALQUER uma destas permissões (rota que cobre mais de uma área). */
  permissaoQualquer?: readonly ChavePermissao[]
  /** Só aparece no menu da loja que liga o interruptor "Atende no salão" (lojas.atende_salao). */
  exigeSalao?: boolean
  /** Pagina do modulo (lazy). Ausente = slot do shell. */
  pagina?: LazyExoticComponent<ComponentType>
}

/** Chave sintética de permissão: só o dono da conta tem (o menu a monta a partir do papel nas lojas). */
export const PERMISSAO_DONO = 'conta:dono'

export const ROTAS: readonly RotaModulo[] = [
  // Operação (o dia a dia ao vivo)
  { caminho: 'pedidos', rotulo: 'Pedidos', descricao: 'Acompanhe os pedidos ao vivo.', icone: ClipboardList, grupo: 'operacao', fixoNoMobile: true, endpoint: 'GET /pedidos', pagina: lazy(() => import('@/modules/pedidos')) },
  { caminho: 'conversas', rotulo: 'Conversas', descricao: 'Atendimento pelo WhatsApp.', icone: MessageCircle, grupo: 'operacao', fixoNoMobile: true, endpoint: 'GET /conversas', pagina: lazy(() => import('@/modules/conversas')) },
  // Cozinha e despacho sao visoes dos pedidos: usam `pedidos:ver` (o cargo financeiro nao as abre).
  { caminho: 'cozinha', rotulo: 'Cozinha', descricao: 'Tela da cozinha: prepare e marque pronto.', icone: ChefHat, grupo: 'operacao', endpoint: 'GET /pedidos', pagina: lazy(() => import('@/modules/kds')) },
  { caminho: 'despacho', rotulo: 'Entregas', descricao: 'Pedidos prontos para sair com o motoboy.', icone: Bike, grupo: 'operacao', endpoint: 'GET /despacho', pagina: lazy(() => import('@/modules/despacho')) },
  { caminho: 'salao', rotulo: 'Salão', descricao: 'Mesas e comandas do salão.', icone: LayoutGrid, grupo: 'operacao', endpoint: 'GET /salao/mesas', exigeSalao: true, pagina: lazy(() => import('@/modules/salao')) },
  { caminho: 'caixa', rotulo: 'Caixa', descricao: 'Abra, registre e feche o caixa do dia.', icone: Wallet, grupo: 'operacao', endpoint: 'GET /caixa/aberto', pagina: lazy(() => import('@/modules/caixa')) },
  // Cardápio (o que você vende)
  { caminho: 'cardapio', rotulo: 'Cardápio', descricao: 'Categorias, itens e opções.', icone: UtensilsCrossed, grupo: 'cardapio', fixoNoMobile: true, endpoint: 'GET /cardapio', pagina: lazy(() => import('@/modules/cardapio')) },
  // A tela de Estoque lê os insumos (estoque-insumos), então a chave é a de insumos, não a de itens.
  { caminho: 'estoque', rotulo: 'Estoque', descricao: 'Insumos e fichas técnicas.', icone: Boxes, grupo: 'cardapio', endpoint: 'GET /estoque-insumos', pagina: lazy(() => import('@/modules/estoque')) },
  // Entrega não tem mais rota própria: o cadastro de entregadores vive em Pessoas, o acerto em
  // Contas a pagar, as zonas no editor da loja (aba Entrega) e o despacho absorve a roteirização.
  // Clientes (relacionamento e marketing)
  { caminho: 'clientes', rotulo: 'Clientes', descricao: 'Quem pede na sua loja.', icone: Users, grupo: 'clientes', endpoint: 'GET /clientes', pagina: lazy(() => import('@/modules/clientes')) },
  // Clientes absorve o CRM (segmentos, ticket, frequência): mesma entidade cliente.
  { caminho: 'campanhas', rotulo: 'Campanhas', descricao: 'Mensagens de WhatsApp para quem já pediu.', icone: Megaphone, grupo: 'clientes', endpoint: 'GET /campanhas', pagina: lazy(() => import('@/modules/campanhas')) },
  { caminho: 'promocoes', rotulo: 'Promoções', descricao: 'Cupons e combos para vender mais.', icone: TicketPercent, grupo: 'clientes', endpoint: 'GET /promocoes', pagina: lazy(() => import('@/modules/promocoes')) },
  { caminho: 'fidelidade', rotulo: 'Clientes fiéis', descricao: 'Pontos ou cashback para quem volta.', icone: Gift, grupo: 'clientes', endpoint: 'GET /fidelidade/programa', pagina: lazy(() => import('@/modules/fidelidade')) },
  // A api de avaliações lê com a chave própria `avaliacoes:ver` (o financeiro não tem).
  { caminho: 'avaliacoes', rotulo: 'Avaliações', descricao: 'O que os clientes acharam dos pedidos.', icone: Star, grupo: 'clientes', endpoint: 'GET /avaliacoes', pagina: lazy(() => import('@/modules/avaliacoes')) },
  // Análise (os números). Dashboard nao tem chave ':ver' inequivoca (guarda por pedidos); sem gate.
  { caminho: 'dashboard', rotulo: 'Dashboard', descricao: 'Números do dia e do período.', icone: BarChart3, grupo: 'analise', fixoNoMobile: true, endpoint: 'GET /dashboard/resumo', pagina: lazy(() => import('@/modules/dashboard')) },
  { caminho: 'relatorios', rotulo: 'Relatórios', descricao: 'Vendas, pagamentos, problemas e retenção.', icone: FileBarChart, grupo: 'analise', endpoint: 'GET /relatorios/dimensoes', pagina: lazy(() => import('@/modules/relatorios')) },
  // Financeiro (o dinheiro)
  { caminho: 'pagamentos', rotulo: 'Pagamentos', descricao: 'Pix dos pedidos e chave Pix.', icone: QrCode, grupo: 'financeiro', endpoint: 'GET /pagamentos', pagina: lazy(() => import('@/modules/pagamentos')) },
  { caminho: 'custos', rotulo: 'Custos do Whaviso', descricao: 'Quanto IA, WhatsApp e mapas custaram. Custo fixo fica em Contas a pagar.', icone: Receipt, grupo: 'financeiro', endpoint: 'GET /custos/resumo', pagina: lazy(() => import('@/modules/custos')) },
  { caminho: 'contas-a-pagar', rotulo: 'Contas a pagar', descricao: 'O que você paga a fornecedores e pessoas.', icone: HandCoins, grupo: 'financeiro', endpoint: 'GET /contas-pagar/contas', pagina: lazy(() => import('@/modules/contas_pagar')) },
  { caminho: 'acerto-motoboy', rotulo: 'Acerto do motoboy', descricao: 'Quanto você deve a cada motoboy.', icone: Bike, grupo: 'financeiro', endpoint: 'GET /contas-pagar/acertos', pagina: lazy(() => import('@/modules/motoboys_conta').then((m) => ({ default: m.AcertoMotoboys }))) },
  { caminho: 'fiscal', rotulo: 'Notas fiscais', descricao: 'Notas fiscais e emissor.', icone: FileText, grupo: 'financeiro', endpoint: 'GET /fiscal/documentos', pagina: lazy(() => import('@/modules/fiscal')) },
  // Minha fatura e a visao do dono sobre a propria assinatura Whaviso; so o dono ve (a api nega 403 ao resto).
  { caminho: 'fatura', rotulo: 'Minha fatura', descricao: 'Sua assinatura e faturas do Whaviso.', icone: ReceiptText, grupo: 'financeiro', permissao: PERMISSAO_DONO, pagina: lazy(() => import('@/modules/plataforma_cobranca').then((m) => ({ default: m.MinhaFaturaPage }))) },
  // Configuração (ajustes da loja e do atendente). Canais absorve os números de WhatsApp;
  // o Atendente reúne chave/consumo, conhecimento e fluxo (tudo que configura a IA).
  // Lojas e Agenda nao tem chave ':ver' propria (config da loja); sem gate.
  { caminho: 'lojas', rotulo: 'Lojas', descricao: 'Perfil, horários, agendamento e área da loja.', icone: Store, grupo: 'config', permissaoQualquer: ['lojas:gerir', 'disponibilidade:ver'], pagina: lazy(() => import('@/modules/lojas')) },
  { caminho: 'agendamento', rotulo: 'Agenda', descricao: 'Pedidos agendados.', icone: CalendarDays, grupo: 'config', endpoint: 'GET /agendamento', pagina: lazy(() => import('@/modules/agendamento')) },
  { caminho: 'pessoas', rotulo: 'Pessoas', descricao: 'Equipe, cargos e escalas.', icone: Contact, grupo: 'config', endpoint: 'GET /pessoas', pagina: lazy(() => import('@/modules/pessoas')) },
  { caminho: 'equipe', rotulo: 'Acessos', descricao: 'Convide gerentes e atendentes e escolha as lojas de cada um.', icone: UserPlus, grupo: 'config', permissao: 'pessoas:gerir', pagina: lazy(() => import('@/modules/equipe')) },
  { caminho: 'motoboys', rotulo: 'Motoboys', descricao: 'Motoboy que atende várias lojas da conta.', icone: Bike, grupo: 'config', endpoint: 'GET /motoboys-conta', pagina: lazy(() => import('@/modules/motoboys_conta')) },
  { caminho: 'canais', rotulo: 'Canais', descricao: 'WhatsApp, iFood e outros canais de pedidos.', icone: Link2, grupo: 'config', endpoint: 'GET /canais', pagina: lazy(() => import('@/modules/canais')) },
  { caminho: 'llm', rotulo: 'Atendente', descricao: 'A IA que atende: chave e consumo, conhecimento e fluxo da conversa.', icone: Bot, grupo: 'config', endpoint: 'GET /llm/credencial', pagina: lazy(() => import('@/modules/llm')) },
  { caminho: 'onboarding', rotulo: 'Primeiros passos', descricao: 'Configure a loja para receber pedidos.', icone: Rocket, grupo: 'config', endpoint: 'GET /onboarding', pagina: lazy(() => import('@/modules/onboarding')) },
  // Suporte: fala com a equipe Whaviso (chamados) e concede/revoga o acesso assistido as conversas.
  // Chave de loja dedicada `suporte_loja:gerir` (nao ha `:ver`); a api decide o acesso real (403).
  { caminho: 'suporte', rotulo: 'Suporte', descricao: 'Fale com a equipe Whaviso e gerencie o acesso dela às suas conversas.', icone: LifeBuoy, grupo: 'config', endpoint: 'GET /suporte/chamados', pagina: lazy(() => import('@/modules/suporte')) },
]

/** Metadados de cada grupo da navegação, na ordem em que aparecem no menu. */
export interface GrupoInfo {
  id: GrupoNav
  rotulo: string
  /** Icone do grupo (um por secao), usado no trilho recolhido da lateral. */
  icone: LucideIcon
  /** Começa aberto no primeiro acesso (sem preferência salva). */
  abertoPadrao?: boolean
}

export const GRUPOS_NAV: readonly GrupoInfo[] = [
  { id: 'operacao', rotulo: 'Operação', icone: ClipboardList, abertoPadrao: true },
  { id: 'analise', rotulo: 'Números e relatórios', icone: BarChart3, abertoPadrao: true },
  { id: 'cardapio', rotulo: 'Cardápio e estoque', icone: UtensilsCrossed },
  { id: 'clientes', rotulo: 'Clientes e marketing', icone: Users },
  { id: 'financeiro', rotulo: 'Financeiro', icone: Wallet },
  { id: 'config', rotulo: 'Configuração', icone: Settings },
]

export const ROTULO_GRUPO: Record<GrupoNav, string> = Object.fromEntries(
  GRUPOS_NAV.map((g) => [g.id, g.rotulo]),
) as Record<GrupoNav, string>

/** Mostra a rota no menu quando ela nao tem gate de permissao, quando a grade do usuario ainda nao
 *  chegou (`granted === null`, para o menu nao piscar vazio), ou quando o usuario tem a permissao.
 *  O servidor segue decidindo o acesso real (nega com 403); isto so adapta o menu ao papel. */
/** Rotas que a conta ainda sem loja precisa ver (so o cadastro da 1a loja). */
export const ROTAS_SEM_LOJA: readonly string[] = ['lojas']

/** Chave de permissão da rota: a que a api exige no `endpoint` da tela (mapa gerado) ou a `permissao` fixa. */
export function chaveDaRota(rota: RotaModulo): string | undefined {
  return rota.endpoint ? chaveDoEndpoint(rota.endpoint) : rota.permissao
}

export function podeVerRota(rota: RotaModulo, granted: Set<string> | null): boolean {
  if (granted === null) return true
  if (rota.permissaoQualquer && !rota.permissaoQualquer.some((p) => granted.has(p))) return false
  const chave = chaveDaRota(rota)
  return !chave || granted.has(chave)
}

/** A loja atual libera a rota? Só o Salão depende da loja: some quando `atende_salao` é falso. */
export function rotaDisponivelNaLoja(rota: RotaModulo, loja: { atende_salao?: boolean | undefined } | null): boolean {
  return !(rota.exigeSalao && loja?.atende_salao === false)
}

/** Rota inicial depois do login. */
export const ROTA_INICIAL = `/${ROTAS[0]?.caminho ?? 'pedidos'}`
