// Entrega fora da área: a tela sugere a taxa da zona mais próxima e o valor do motoboy padrão.
// O dono vê os dois valores preenchidos e pode mudar na hora. O servidor usa o mesmo valor padrão
// se o pedido sair sem repasse, assim o acerto do motoboy nunca recebe R$ 0,00 por essa entrega.
import { consultar, sql, type Executor } from '@whaviso/shared/db'
import { ZonaAreaPoligono, ZonaAreaRaio } from '@whaviso/shared/contracts'
import { distanciaMetros, type Ponto } from '@whaviso/shared/zonas'

export interface ZonaComValor {
  loja_id: string
  nome: string
  tipo: 'bairro' | 'poligono' | 'raio'
  area: unknown
  taxa_cliente_centavos: number
  valor_motoboy_centavos: number
}

export interface SugestaoForaDaArea {
  zona_nome: string | null
  taxa_centavos: number
  valor_motoboy_centavos: number
}

export type ZonasComValor = ReadonlyMap<string, readonly ZonaComValor[]>

export async function zonasComValorDasLojas(ex: Executor, lojas: string[]): Promise<ZonasComValor> {
  const linhas = await consultar<ZonaComValor>(
    ex,
    sql`select loja_id, nome, tipo::text as tipo, area, taxa_cliente_centavos, valor_motoboy_centavos
          from public.zonas_entrega
         where loja_id = any(${lojas}::uuid[]) and ativo
         order by criado_em, id`,
  )
  const m = new Map<string, ZonaComValor[]>()
  for (const z of linhas) m.set(z.loja_id, [...(m.get(z.loja_id) ?? []), z])
  return m
}

/** Maior valor de motoboy entre as zonas da loja: o padrão quando o pedido está fora de todas. */
export function maiorValorMotoboy(zonas: readonly ZonaComValor[]): number {
  return zonas.reduce((m, z) => Math.max(m, z.valor_motoboy_centavos), 0)
}

/** Centro da zona de raio ou média dos vértices da de polígono; zona de bairro não tem ponto. */
function centroDaZona(z: ZonaComValor): Ponto | null {
  if (z.tipo === 'raio') {
    const r = ZonaAreaRaio.safeParse(z.area)
    return r.success ? r.data.centro : null
  }
  if (z.tipo === 'poligono') {
    const r = ZonaAreaPoligono.safeParse(z.area)
    if (!r.success) return null
    const anel = r.data.coordinates[0]!.slice(0, -1)
    if (anel.length === 0) return null
    // Posição do polígono é [lng, lat] (GeoJSON).
    const lng = anel.reduce((s, p) => s + p[0], 0) / anel.length
    const lat = anel.reduce((s, p) => s + p[1], 0) / anel.length
    return { lat, lng }
  }
  return null
}

/**
 * Sugestão para um pedido fora da área: a taxa vem da zona mais próxima do endereço. Sem coordenada
 * no pedido ou sem zona com ponto, vale a zona de maior taxa. O valor do motoboy é o maior da loja.
 */
export function sugerirForaDaArea(zonas: readonly ZonaComValor[], ponto: Ponto | null): SugestaoForaDaArea | null {
  if (zonas.length === 0) return null
  let escolhida: ZonaComValor | null = null
  if (ponto) {
    let melhor = Infinity
    for (const z of zonas) {
      const c = centroDaZona(z)
      if (!c) continue
      const d = distanciaMetros(ponto, c)
      if (d < melhor) {
        melhor = d
        escolhida = z
      }
    }
  }
  escolhida ??= zonas.reduce((m, z) => (z.taxa_cliente_centavos > m.taxa_cliente_centavos ? z : m))
  return {
    zona_nome: escolhida.nome,
    taxa_centavos: escolhida.taxa_cliente_centavos,
    valor_motoboy_centavos: maiorValorMotoboy(zonas),
  }
}

/** Grava o repasse padrão no pedido que ainda não tem valor. Devolve se gravou. */
export async function preencherRepassePadrao(
  ex: Executor, lojaId: string, pedidoId: string, valorCentavos: number,
): Promise<boolean> {
  if (valorCentavos <= 0) return false
  const r = await consultar<{ id: string }>(
    ex,
    sql`update public.pedidos set valor_motoboy_centavos = ${valorCentavos}
         where id = ${pedidoId} and loja_id = ${lojaId} and zona_id is null
           and coalesce(valor_motoboy_centavos, 0) = 0
     returning id`,
  )
  return r.length > 0
}
