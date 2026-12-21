// Itens do console da plataforma (equipe Whaviso). Cada tela declara o `endpoint` da sua leitura
// principal; a chave de permissão vem do mapa gerado da api (shared/permissoes), não é digitada aqui.
import { BarChart3, FlaskConical, Filter, KeyRound, LifeBuoy, MessageSquareText, Package, UserX, Settings, ShieldCheck, Smartphone, Users, Wallet, type LucideIcon } from 'lucide-react'
import { chaveDoEndpoint, type EndpointComPermissao } from '@/shared/permissoes'

export interface ItemOperador {
  caminho: string
  rotulo: string
  icone: LucideIcon
  /** Endpoint da leitura principal da tela: a api exige a chave de permissão dele. */
  endpoint: EndpointComPermissao
}

export const NAV_OPERADOR: readonly ItemOperador[] = [
  { caminho: 'painel', rotulo: 'Painel', icone: BarChart3, endpoint: 'GET /plataforma-painel/resumo' },
  { caminho: 'usuarios', rotulo: 'Usuários', icone: Users, endpoint: 'GET /plataforma-usuarios/contas' },
  // Números de WhatsApp de qualquer loja (suporte).
  { caminho: 'numeros', rotulo: 'Números', icone: Smartphone, endpoint: 'GET /plataforma-numeros/lojas/:lojaId/numeros' },
  // Templates de campanha que a Meta aprovou (a loja os escolhe ao criar a campanha).
  { caminho: 'templates', rotulo: 'Templates', icone: MessageSquareText, endpoint: 'GET /plataforma-templates' },
  // Chamados de todas as lojas e visualizador somente leitura de conversas sob consentimento.
  { caminho: 'suporte', rotulo: 'Suporte', icone: LifeBuoy, endpoint: 'GET /plataforma-suporte/chamados' },
  { caminho: 'cobranca', rotulo: 'Cobrança', icone: Wallet, endpoint: 'GET /plataforma-cobranca/faturas' },
  // Catálogo de planos: só quem gere.
  { caminho: 'planos', rotulo: 'Planos', icone: Package, endpoint: 'GET /plataforma-cobranca/planos' },
  { caminho: 'funil', rotulo: 'Funil', icone: Filter, endpoint: 'GET /plataforma-funil/prospectos' },
  // Grade de acessos por cargo: só admin por padrão.
  { caminho: 'acessos', rotulo: 'Acessos', icone: ShieldCheck, endpoint: 'GET /acessos' },
  // Allowlist de login (quem pode entrar ou criar conta).
  { caminho: 'acessos-login', rotulo: 'Logins', icone: KeyRound, endpoint: 'GET /acessos-login' },
  // LGPD: anonimizar cliente a pedido do titular.
  { caminho: 'lgpd', rotulo: 'LGPD', icone: UserX, endpoint: 'POST /plataforma-lgpd/anonimizar-cliente' },
  // Central de evals: mede a LLM e o RAG do atendente.
  { caminho: 'evals', rotulo: 'Evals', icone: FlaskConical, endpoint: 'GET /plataforma-evals/suites' },
  // Credenciais e segredos da plataforma (Asaas, número oficial, e-mail, pool de IA).
  { caminho: 'configuracoes', rotulo: 'Configurações', icone: Settings, endpoint: 'GET /credenciais-plataforma/email' },
]

/** Chave de permissão do item, tirada do mapa gerado. */
export function chaveDoItemConsole(item: ItemOperador): string {
  return chaveDoEndpoint(item.endpoint)
}
