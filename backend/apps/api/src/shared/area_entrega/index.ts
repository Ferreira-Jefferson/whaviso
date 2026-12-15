// Aviso de "fora da área de entrega" para pedido de entrega sem zona.
// Fica em shared porque pedidos e despacho precisam da mesma regra e módulo não importa módulo.
//
// Regra: o pedido é marcado quando é de entrega, não tem zona e o endereço não casa com nenhuma
// zona de bairro ativa. A loja sem zona cadastrada nunca marca (ela não restringe a área).
// Zona de polígono ou raio não livra o pedido: quem grava o pedido já resolveu a zona (e gravou
// `zona_id`) quando o endereço cabia nela. Pedido sem `zona_id` que não casa por bairro é "não sei
// se está na área", e o dono confere (rodada 3, Kenji). A cobrança continua no módulo zonas_entrega.
import { consultar, sql, type Executor } from '@whaviso/shared/db'

export interface ZonaAtiva {
  tipo: 'bairro' | 'poligono' | 'raio'
  bairro: string | null
}

/** Mesma chave de comparação do módulo zonas_entrega: sem acento, minúscula, espaço único. */
export function normalizarBairro(s: string): string {
  return s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim()
}

export function zonasAtivasDaLoja(ex: Executor, lojaId: string) {
  return consultar<ZonaAtiva>(
    ex,
    sql`select tipo::text as tipo, bairro from public.zonas_entrega where loja_id = ${lojaId} and ativo`,
  )
}

export function pedidoForaDaArea(
  zonas: readonly ZonaAtiva[],
  p: { modalidade: 'entrega' | 'retirada'; zona_id: string | null; bairro: string | null },
): boolean {
  if (p.modalidade !== 'entrega' || p.zona_id !== null) return false
  if (zonas.length === 0) return false
  if (p.bairro === null || p.bairro.trim() === '') return true
  const chave = normalizarBairro(p.bairro)
  return !zonas.some((z) => z.tipo === 'bairro' && z.bairro !== null && normalizarBairro(z.bairro) === chave)
}
