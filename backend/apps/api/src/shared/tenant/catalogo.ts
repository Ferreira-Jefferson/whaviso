// Catalogo de permissoes (motor de autorizacao editavel). Fonte dos PADROES semeados na
// migration 0072 e fallback quando o banco ainda nao respondeu. Em runtime a verdade e a
// grade em `papel_permissoes` (ver grade.ts); este arquivo so define chaves, rotulos e os
// padroes que reproduzem o comportamento anterior ao motor (nao regredir).
//
// Papeis sao FIXOS (nao customizaveis). `admin` (console) e `dono` (loja) sao sempre tudo
// e nao sao editaveis (trava anti-lockout).
import type { PapelMembro, PapelOperador } from '@whaviso/shared/contracts'

export type EscopoAcesso = 'console' | 'loja'

/** Ordem de privilegio crescente (so para exibicao na grade). */
export const PAPEIS_CONSOLE = ['convidado', 'suporte', 'financeiro', 'operador', 'admin'] as const satisfies readonly PapelOperador[]
export const PAPEIS_LOJA = ['convidado', 'atendente', 'financeiro', 'gerente', 'dono'] as const satisfies readonly PapelMembro[]

/** Papel que e sempre tudo em cada escopo e nao pode ser editado. */
export const PAPEL_FIXO: Record<EscopoAcesso, string> = { console: 'admin', loja: 'dono' }

/** Permissoes que so o papel fixo pode ter (nunca delegaveis pela grade). */
export const SO_PAPEL_FIXO: readonly string[] = ['acessos:gerir']

interface Def<P extends string> {
  chave: string
  rotulo: string
  /** Papeis (alem do fixo) que a tem por padrao. */
  padrao: readonly P[]
}

const CONSOLE = [
  { chave: 'usuarios_plataforma:ver', rotulo: 'Ver usuários (contas e fichas)', padrao: ['convidado', 'suporte', 'financeiro', 'operador'] },
  { chave: 'usuarios_plataforma:criar', rotulo: 'Cadastrar usuário (nova conta ou vínculo a loja existente)', padrao: [] },
  // `convidado` NAO ve faturas/assinaturas por desenho (so usuarios e o painel de metricas):
  // por desenho na grade do console (`ver fatura` = `-` para `convidado`).
  { chave: 'cobranca:ver', rotulo: 'Ver assinaturas e faturas', padrao: ['suporte', 'financeiro', 'operador'] },
  { chave: 'cobranca:gerir', rotulo: 'Gerir assinaturas, dar baixa e gerar faturas', padrao: ['financeiro', 'operador'] },
  { chave: 'planos:gerir', rotulo: 'Gerir catálogo de planos', padrao: ['financeiro'] },
  { chave: 'funil:ver', rotulo: 'Ver funil e prospectos', padrao: ['operador'] },
  { chave: 'funil:gerir', rotulo: 'Gerir funil e prospectos', padrao: ['operador'] },
  { chave: 'painel:ver', rotulo: 'Ver o painel de métricas (não afeta a entrada no console)', padrao: ['convidado', 'suporte', 'financeiro', 'operador'] },
  { chave: 'custos_plataforma:ver', rotulo: 'Ver custos da plataforma', padrao: ['financeiro', 'operador'] },
  { chave: 'equipe:gerir', rotulo: 'Gerir equipe da plataforma', padrao: [] },
  { chave: 'chaves_api:gerir', rotulo: 'Gerir chaves de API das contas', padrao: [] },
  { chave: 'acessos:gerir', rotulo: 'Gerir acessos (esta grade)', padrao: [] },
  { chave: 'evals:ver', rotulo: 'Ver a central de evals (suites, casos e execuções)', padrao: ['operador'] },
  { chave: 'evals:rodar', rotulo: 'Gerir suites e casos e disparar execuções de evals', padrao: ['operador'] },
  { chave: 'numeros_plataforma:ver', rotulo: 'Ver números de WhatsApp das lojas (todas as contas)', padrao: ['suporte', 'operador'] },
  { chave: 'numeros_plataforma:gerir', rotulo: 'Conectar, pausar e reconectar números de qualquer loja', padrao: ['operador'] },
  { chave: 'suporte_plataforma:ver', rotulo: 'Ver chamados de suporte e acessos assistidos', padrao: ['suporte', 'operador'] },
  { chave: 'suporte_plataforma:atender', rotulo: 'Responder chamados e abrir sessão de acesso assistido', padrao: ['suporte', 'operador'] },
  { chave: 'acessos_login:gerir', rotulo: 'Aprovar e revogar logins (e-mails que podem criar conta)', padrao: [] },
  { chave: 'lgpd:anonimizar', rotulo: 'Anonimizar cliente a pedido do titular (LGPD)', padrao: ['operador'] },
] as const satisfies readonly Def<PapelOperador>[]

const LOJA = [
  // Administracao da propria CONTA (renomear, membros, convites, assinatura) e a desativacao/reativacao
  // de loja NAO estao na grade: sao operacoes FIXAS de dono (nao delegaveis), checadas direto no codigo
  // (contexto.ts e lojas/routes.ts). Por isso aqui nao ha chave `conta:gerir`.
  { chave: 'loja:gerir', rotulo: 'Configuração geral da loja (onboarding)', padrao: ['gerente'] },
  { chave: 'lojas:gerir', rotulo: 'Editar dados, branding, pausa e capacidade da loja', padrao: ['gerente'] },
  { chave: 'pedidos:ver', rotulo: 'Ver pedidos', padrao: ['convidado', 'atendente', 'gerente'] },
  { chave: 'pedidos:gerir', rotulo: 'Gerir pedidos', padrao: ['atendente', 'gerente'] },
  { chave: 'conversas:atender', rotulo: 'Atender conversas', padrao: ['atendente', 'gerente'] },
  { chave: 'relatorios:ver', rotulo: 'Ver relatórios e métricas', padrao: ['convidado', 'gerente', 'financeiro'] },
  { chave: 'clientes:ver', rotulo: 'Ver clientes', padrao: ['convidado', 'atendente', 'gerente'] },
  { chave: 'clientes:gerir', rotulo: 'Gerir clientes e endereços', padrao: ['atendente', 'gerente'] },
  { chave: 'dados_sensiveis:revelar', rotulo: 'Revelar telefone e Pix em claro', padrao: ['gerente'] },
  { chave: 'pessoas:ver', rotulo: 'Ver equipe da loja (pessoas)', padrao: ['gerente'] },
  { chave: 'pessoas:gerir', rotulo: 'Gerir equipe da loja (pessoas)', padrao: ['gerente'] },
  { chave: 'fiscal:ver', rotulo: 'Ver notas fiscais', padrao: ['gerente', 'financeiro'] },
  { chave: 'fiscal:gerir', rotulo: 'Emitir e cancelar notas fiscais', padrao: ['gerente', 'financeiro'] },
  { chave: 'fiscal:configurar', rotulo: 'Configurar credencial do emissor fiscal', padrao: [] },
  { chave: 'custos:ver', rotulo: 'Ver custos da loja', padrao: ['gerente', 'financeiro'] },
  { chave: 'contas_pagar:ver', rotulo: 'Ver contas a pagar', padrao: ['gerente', 'financeiro'] },
  { chave: 'contas_pagar:gerir', rotulo: 'Gerir contas a pagar e fornecedores', padrao: ['gerente', 'financeiro'] },
  { chave: 'promocoes:ver', rotulo: 'Ver promoções', padrao: ['gerente'] },
  { chave: 'promocoes:gerir', rotulo: 'Gerir promoções', padrao: ['gerente'] },
  // Granularidade por modulo (0073): substitui o guard grosso `loja:gerir` / `pedidos:gerir`.
  // Cada padrao reproduz EXATAMENTE quem passava no guard antigo; `convidado` so ganha `:ver`.
  { chave: 'cardapio:ver', rotulo: 'Ver cardápio', padrao: ['convidado', 'atendente', 'gerente'] },
  { chave: 'cardapio:gerir', rotulo: 'Gerir cardápio (estrutura, grupos, ficha técnica, importação)', padrao: ['gerente'] },
  { chave: 'cardapio:disponibilidade', rotulo: 'Ligar e desligar itens e opções do cardápio', padrao: ['atendente', 'gerente'] },
  { chave: 'fluxo:ver', rotulo: 'Ver fluxos do atendente', padrao: ['atendente', 'gerente'] },
  { chave: 'fluxo:gerir', rotulo: 'Editar, publicar e ativar fluxos', padrao: ['gerente'] },
  { chave: 'conhecimento:ver', rotulo: 'Ver base de conhecimento, avaliação e feedback', padrao: ['gerente'] },
  { chave: 'conhecimento:gerir', rotulo: 'Curar base de conhecimento, avaliação e feedback', padrao: ['gerente'] },
  { chave: 'ia:ver', rotulo: 'Ver estado e consumo da IA', padrao: ['gerente'] },
  { chave: 'ia:configurar', rotulo: 'Configurar credencial da IA (chave do provedor)', padrao: [] },
  { chave: 'canais:ver', rotulo: 'Ver canais de venda e pedidos importados', padrao: ['gerente'] },
  { chave: 'canais:gerir', rotulo: 'Ajustar e sincronizar canais de venda', padrao: ['gerente'] },
  { chave: 'canais:configurar', rotulo: 'Conectar canal de venda (credenciais)', padrao: [] },
  { chave: 'conversas:ver', rotulo: 'Ver conversas', padrao: ['atendente', 'gerente'] },
  { chave: 'salao:ver', rotulo: 'Ver mesas e comandas', padrao: ['atendente', 'gerente'] },
  { chave: 'salao:operar', rotulo: 'Operar comandas (abrir, lançar, fechar)', padrao: ['atendente', 'gerente'] },
  { chave: 'salao:gerir', rotulo: 'Gerir mesas do salão', padrao: ['gerente'] },
  { chave: 'caixa:ver', rotulo: 'Ver caixa e relatório de fechamento', padrao: ['atendente', 'gerente', 'financeiro'] },
  { chave: 'caixa:gerir', rotulo: 'Operar caixa (abrir, movimentar, fechar)', padrao: ['atendente', 'gerente', 'financeiro'] },
  { chave: 'estoque_insumos:ver', rotulo: 'Ver estoque de insumos', padrao: ['convidado', 'gerente'] },
  { chave: 'estoque_insumos:gerir', rotulo: 'Gerir estoque de insumos e movimentos', padrao: ['gerente'] },
  { chave: 'estoque_itens:ver', rotulo: 'Ver estoque por item', padrao: ['convidado', 'atendente', 'gerente'] },
  { chave: 'estoque_itens:gerir', rotulo: 'Gerir estoque por item (controle e movimentos)', padrao: ['gerente'] },
  { chave: 'campanhas:ver', rotulo: 'Ver campanhas', padrao: ['gerente'] },
  { chave: 'campanhas:gerir', rotulo: 'Criar, disparar e cancelar campanhas', padrao: ['gerente'] },
  { chave: 'fidelidade:ver', rotulo: 'Ver programa e saldos de fidelidade', padrao: ['atendente', 'gerente'] },
  { chave: 'fidelidade:operar', rotulo: 'Acumular e resgatar pontos de fidelidade', padrao: ['atendente', 'gerente'] },
  { chave: 'fidelidade:gerir', rotulo: 'Configurar o programa de fidelidade', padrao: ['gerente'] },
  { chave: 'disponibilidade:ver', rotulo: 'Ver horários, agendamento e exceções', padrao: ['convidado', 'atendente', 'gerente'] },
  { chave: 'disponibilidade:gerir', rotulo: 'Gerir horários, agendamento e exceções', padrao: ['gerente'] },
  { chave: 'zonas_entrega:ver', rotulo: 'Ver zonas de entrega', padrao: ['convidado', 'atendente', 'gerente'] },
  { chave: 'zonas_entrega:gerir', rotulo: 'Gerir zonas de entrega', padrao: ['gerente'] },
  { chave: 'numeros_whatsapp:ver', rotulo: 'Ver números de WhatsApp', padrao: ['gerente'] },
  { chave: 'numeros_whatsapp:gerir', rotulo: 'Conectar, pausar e reconectar números de WhatsApp', padrao: ['gerente'] },
  { chave: 'pagamentos:ver', rotulo: 'Ver chave Pix e cobranças', padrao: ['gerente'] },
  { chave: 'pagamentos:gerir', rotulo: 'Gerir chave Pix e cobranças (criar, conciliar, cancelar)', padrao: ['gerente'] },
  { chave: 'roteirizacao:ver', rotulo: 'Ver configuração de despacho', padrao: ['atendente', 'gerente'] },
  { chave: 'roteirizacao:operar', rotulo: 'Operar roteirização (sugerir, aceitar, reordenar)', padrao: ['atendente', 'gerente'] },
  { chave: 'roteirizacao:gerir', rotulo: 'Configurar despacho e geocodificar endereços', padrao: ['gerente'] },
  { chave: 'suporte_loja:gerir', rotulo: 'Abrir chamado de suporte e conceder ou revogar acesso assistido', padrao: ['gerente'] },
  // Conectar ou reconectar o número troca o canal de venda: padrão só do dono (como `canais:configurar`).
  { chave: 'numeros_whatsapp:conectar', rotulo: 'Conectar e reconectar o número de WhatsApp da loja', padrao: [] },
  // Trocar a chave Pix desvia o dinheiro da loja: padrão só do dono (rodada 4, kenji-r4-002).
  { chave: 'pagamentos:pix_trocar', rotulo: 'Cadastrar ou trocar a chave Pix da loja', padrao: [] },
  // Ligar cartão e mudar o modo do Pix geram taxa na conta do dono: padrão só do dono (rodada 10, marcos-r10-p3-gerente-recebimento).
  { chave: 'pagamentos:configurar', rotulo: 'Mudar a configuração de recebimento (modo do Pix, taxa e cartão)', padrao: [] },
  // Avaliações têm chave própria: o financeiro lia com `relatorios:ver` (rodada 10, tania-r10-p3-avaliacoes).
  { chave: 'avaliacoes:ver', rotulo: 'Ver avaliações dos clientes', padrao: ['convidado', 'gerente'] },
] as const satisfies readonly Def<PapelMembro>[]

export type PermissaoConsole = (typeof CONSOLE)[number]['chave']
export type PermissaoLoja = (typeof LOJA)[number]['chave']
export type Permissao = PermissaoConsole | PermissaoLoja

export interface DefinicaoPermissao {
  chave: Permissao
  escopo: EscopoAcesso
  rotulo: string
  ordem: number
  /** Papeis (alem do fixo) com a permissao por padrao. */
  padrao: readonly string[]
}

function montar(escopo: EscopoAcesso, defs: readonly Def<string>[]): DefinicaoPermissao[] {
  return defs.map((d, i) => ({
    chave: d.chave as Permissao,
    escopo,
    rotulo: d.rotulo,
    ordem: (i + 1) * 10,
    padrao: d.padrao,
  }))
}

/** Catalogo completo (console + loja). */
export const CATALOGO: readonly DefinicaoPermissao[] = [...montar('console', CONSOLE), ...montar('loja', LOJA)]

const POR_CHAVE = new Map<string, DefinicaoPermissao>(CATALOGO.map((d) => [d.chave, d]))

export function definicaoDe(chave: string): DefinicaoPermissao | undefined {
  return POR_CHAVE.get(chave)
}

/** Padrao semeado: o papel tem a permissao? (o papel fixo sempre tem). */
export function padraoPermite(escopo: EscopoAcesso, papel: string, chave: string): boolean {
  const d = POR_CHAVE.get(chave)
  if (!d || d.escopo !== escopo) return false
  if (papel === PAPEL_FIXO[escopo]) return true
  return d.padrao.includes(papel)
}
