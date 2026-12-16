// Casamento puro de um endereço com a zona de entrega (sem I/O). Fica em @whaviso/shared porque a
// api (resolver, pedido à mão, canais) e o atendente do WhatsApp precisam da mesma regra, e app não
// importa app. A loja escolhe como a entrega é cobrada (`modo`):
//   - 'bairro' (padrão): 1 bairro exato, 2 polígono, 3 raio. O bairro cadastrado vence a área.
//   - 'distancia': 1 polígono, 2 raio, 3 bairro. A área vence; o bairro só vale quando nenhuma área
//     casa (ou o endereço não tem ponto). Empate no mesmo nível: menor taxa; depois, a mais antiga.
import { ZonaAreaPoligono, ZonaAreaRaio } from '../contracts/zonas_entrega'
import { normalizarBairro, pontoNoPoligono, pontoNoRaio, type Ponto } from './geo'

export type ModoCobrancaZona = 'bairro' | 'distancia'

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

/** Nível de prioridade da zona para o endereço (1 vence). null = não casa. */
function nivelDaZona(
  z: ZonaCasavel,
  bairroNorm: string | null,
  ponto: Ponto | null,
  modo: ModoCobrancaZona,
): 1 | 2 | 3 | null {
  const nivelBairro = modo === 'bairro' ? 1 : 3
  const nivelPoligono = modo === 'bairro' ? 2 : 1
  const nivelRaio = modo === 'bairro' ? 3 : 2
  if (z.tipo === 'bairro') {
    return bairroNorm !== null && z.bairro !== null && normalizarBairro(z.bairro) === bairroNorm ? nivelBairro : null
  }
  if (ponto === null) return null
  const area = lerAreaZona(z.tipo, z.area)
  if (!area) return null
  if ('type' in area) return pontoNoPoligono(ponto, area.coordinates[0]!) ? nivelPoligono : null
  return pontoNoRaio(ponto, area.centro, area.metros) ? nivelRaio : null
}

/** `ativas` vem da mais antiga para a mais nova. Sem zona que case: null. */
export function escolherZona<T extends ZonaCasavel>(
  ativas: readonly T[],
  e: { bairro?: string | null | undefined; lat?: number | null | undefined; lng?: number | null | undefined },
  modo: ModoCobrancaZona = 'bairro',
): T | null {
  const bairroNorm = e.bairro != null ? normalizarBairro(e.bairro) : null
  const ponto: Ponto | null = e.lat != null && e.lng != null ? { lat: e.lat, lng: e.lng } : null
  let melhor: { z: T; nivel: number } | null = null
  for (const z of ativas) {
    const nivel = nivelDaZona(z, bairroNorm, ponto, modo)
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
