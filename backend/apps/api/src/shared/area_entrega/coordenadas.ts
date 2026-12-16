// Coordenada de um endereço para casar zona por raio ou polígono. Fica em shared porque o resolver
// (zonas_entrega) e o pedido lançado à mão (pedidos) precisam da mesma regra, e módulo não importa módulo.
// Só geocodifica quando precisa: sem lat/lng gravados, sem zona de bairro que case e com zona de área
// ativa. A consulta ao provedor leva SÓ campos de endereço (LGPD). Não grava nada: quem grava lat/lng
// no endereço é o módulo roteirizacao.
import { criarMapasOsmDoAmbiente, falha, Transitorio, type ClienteMapas } from '@whaviso/shared/clientes'
import { consultar, sql, type Executor } from '@whaviso/shared/db'
import { modoCobrancaDaLoja } from './casamento'
import { normalizarBairro } from './index'

export interface EnderecoGeo {
  logradouro?: string | null | undefined
  numero?: string | null | undefined
  bairro?: string | null | undefined
  cidade?: string | null | undefined
  uf?: string | null | undefined
  cep?: string | null | undefined
  lat?: number | null | undefined
  lng?: number | null | undefined
}

export interface CoordenadaDaZona {
  lat: number | null
  lng: number | null
  /** true quando a zona dependia de coordenada e o provedor não achou o endereço. */
  semCoordenada: boolean
}

/** Provedor real quando as vars API_MAPAS_* existem; senão, um que sempre falha (nunca inventa ponto). */
export function mapasPadraoDeZona(): ClienteMapas {
  const real = criarMapasOsmDoAmbiente()
  if (real) return real
  const erro = () => falha(new Transitorio('provedor de mapas não configurado', { codigo: 'mapas_nao_configurado' }))
  return { geocodificar: async () => erro(), matriz: async () => erro(), rota: async () => erro() }
}

function consulta(e: EnderecoGeo): string | null {
  const logradouro = e.logradouro?.trim()
  if (!logradouro) return null
  const rua = [logradouro, e.numero?.trim()].filter(Boolean).join(', ')
  const cidadeUf = [e.cidade?.trim(), e.uf?.trim()].filter(Boolean).join(' - ')
  return [rua, e.bairro?.trim(), cidadeUf, e.cep?.trim(), 'Brasil'].filter(Boolean).join(', ').slice(0, 500)
}

export async function coordenadaDaZona(
  ex: Executor,
  mapas: ClienteMapas,
  lojaId: string,
  e: EnderecoGeo,
): Promise<CoordenadaDaZona> {
  if (e.lat != null && e.lng != null) return { lat: e.lat, lng: e.lng, semCoordenada: false }
  const zonas = await consultar<{ tipo: string; bairro: string | null }>(
    ex,
    sql`select tipo::text as tipo, bairro from public.zonas_entrega where loja_id = ${lojaId} and ativo`,
  )
  const bairro = e.bairro ? normalizarBairro(e.bairro) : null
  const porBairro = zonas.some(
    (z) => z.tipo === 'bairro' && z.bairro !== null && bairro !== null && normalizarBairro(z.bairro) === bairro,
  )
  const precisaDeArea = zonas.some((z) => z.tipo !== 'bairro')
  // Cobrança pelo bairro: o bairro cadastrado já resolve e dispensa o ponto. Pela distância, a área vence o
  // bairro, então o ponto é necessário mesmo com o bairro cadastrado.
  const modo = await modoCobrancaDaLoja(ex, lojaId)
  if ((porBairro && modo === 'bairro') || !precisaDeArea) return { lat: null, lng: null, semCoordenada: false }
  const q = consulta(e)
  // Sem texto de rua (so o bairro) nao ha o que geocodificar: nao e "nao achei", e "fora da area".
  if (q === null) return { lat: null, lng: null, semCoordenada: false }
  const r = await mapas.geocodificar(q)
  if (!r.ok) return { lat: null, lng: null, semCoordenada: true }
  return { lat: Math.round(r.valor.lat * 1e6) / 1e6, lng: Math.round(r.valor.lng * 1e6) / 1e6, semCoordenada: false }
}
