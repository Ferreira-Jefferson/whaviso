// Rotulos e tons de exibicao do suporte. Significado nunca so por cor: sempre texto.
import type { StatusChamado } from '@/shared/contracts/_generated/suporte'

export type TomBadge = 'neutro' | 'marca' | 'sucesso' | 'atencao' | 'erro'

export const ROTULO_STATUS: Record<StatusChamado, string> = {
  aberto: 'Aberto',
  respondido: 'Respondido',
  resolvido: 'Resolvido',
}

export const TOM_STATUS: Record<StatusChamado, TomBadge> = {
  aberto: 'atencao',
  respondido: 'marca',
  resolvido: 'sucesso',
}

/** Texto simples do que o operador leu, a partir da rota gravada no log ("GET /v1/conversas/:id"). */
export function rotuloLeitura(acao: string): string {
  const rota = acao.replace(/^[A-Z]+\s+/, '').replace(/^\/v1\//, '')
  const [recurso = '', ...resto] = rota.split('/').filter(Boolean)
  const detalhe = resto.length > 0
  const nomes: Record<string, [string, string]> = {
    conversas: ['as conversas', 'uma conversa'],
    pedidos: ['os pedidos', 'um pedido'],
    clientes: ['os clientes', 'um cliente'],
  }
  const par = nomes[recurso]
  if (par) return `Leu ${detalhe ? par[1] : par[0]}`
  return 'Leu dados da loja'
}
