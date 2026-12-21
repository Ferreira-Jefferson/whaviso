import type { TipoEvento } from '../contracts/_generated'

/** Prefixo (queryKey[0]) das queries invalidadas por tipo de evento. Cada FR-* usa essas chaves. */
export const MAPA_INVALIDACAO: Record<TipoEvento, readonly string[]> = {
  'pedido.atualizado': ['pedidos', 'despacho', 'dashboard', 'caixa'],
  'conversa.mensagem': ['conversas'],
  'conversa.handoff': ['conversas'],
  'caixa.atualizado': ['caixa', 'dashboard'],
  // O dono mudou o cargo ou tirou o acesso desta pessoa: refaz a grade e as lojas (raiz 'lojas').
  'acesso.alterado': ['lojas'],
}
