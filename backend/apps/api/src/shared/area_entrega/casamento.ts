// Casamento de um endereço com a zona de entrega. Fica em shared porque o módulo zonas_entrega
// (resolver) e o módulo pedidos (pedido lançado à mão) precisam da mesma regra, e módulo não
// importa módulo. Precedência fixa: 1 bairro exato, 2 polígono, 3 raio; empate: menor taxa.
import { ZonaAreaPoligono, ZonaAreaRaio } from '@whaviso/shared/contracts'
import { consultar, sql, type Executor } from '@whaviso/shared/db'
import { normalizarBairro, pontoNoPoligono, pontoNoRaio, type Ponto } from './geo'

export interface ZonaCasavel {
  tipo: 'bairro' | 'poligono' | 'raio'
  bairro: string | null
  area: unknown
  taxa_cliente_centavos: number
}

type AreaLida =
  | { type: 'Polygon'; coordinates: Array<Array<[number, number]>> }
  | { centro: Ponto; metros: number }

// jsonb sempre lido via schema (SEC-081); dado fora do contrato vira null.
function lerAreaZona(tipo: ZonaCasavel['tipo'], area: unknown): AreaLida | null {
  if (area === null || area === undefined) return null
  const schema = tipo === 'poligono' ? ZonaAreaPoligono : tipo === 'raio' ? ZonaAreaRaio : null
  if (!schema) return null
  const r = schema.safeParse(area)
  return r.success ? (r.data as AreaLida) : null
}

function casaComZona(z: ZonaCasavel, bairroNorm: string | null, ponto: Ponto | null): 1 | 2 | 3 | null {
  if (z.tipo === 'bairro') {
    return bairroNorm !== null && z.bairro !== null && normalizarBairro(z.bairro) === bairroNorm ? 1 : null
  }
  if (ponto === null) return null
  const area = lerAreaZona(z.tipo, z.area)
  if (!area) return null
  if ('type' in area) return pontoNoPoligono(ponto, area.coordinates[0]!) ? 2 : null
  return pontoNoRaio(ponto, area.centro, area.metros) ? 3 : null
}

/** `ativas` vem da mais antiga para a mais nova. Sem zona que case: null. */
export function escolherZona<T extends ZonaCasavel>(
  ativas: readonly T[],
  e: { bairro?: string | null | undefined; lat?: number | null | undefined; lng?: number | null | undefined },
): T | null {
  const bairroNorm = e.bairro != null ? normalizarBairro(e.bairro) : null
  const ponto: Ponto | null = e.lat != null && e.lng != null ? { lat: e.lat, lng: e.lng } : null
  let melhor: { z: T; nivel: number } | null = null
  for (const z of ativas) {
    const nivel = casaComZona(z, bairroNorm, ponto)
    if (nivel === null) continue
    if (
      melhor === null ||
      nivel < melhor.nivel ||
      (nivel === melhor.nivel && z.taxa_cliente_centavos < melhor.z.taxa_cliente_centavos)
    ) {
      melhor = { z, nivel }
    }
  }
  return melhor?.z ?? null
}

export interface ZonaDoEndereco extends ZonaCasavel {
  id: string
  nome: string
}

/** Zona ativa da loja que cobre o endereço (bairro, polígono ou raio). null = fora da área. */
export async function zonaDoEndereco(
  ex: Executor,
  lojaId: string,
  e: { bairro: string | null; lat: number | null; lng: number | null },
): Promise<ZonaDoEndereco | null> {
  const ativas = await consultar<ZonaDoEndereco>(
    ex,
    sql`select id, nome, tipo::text as tipo, bairro, area, taxa_cliente_centavos
          from public.zonas_entrega where loja_id = ${lojaId} and ativo order by criado_em, id`,
  )
  return escolherZona(ativas, e)
}
