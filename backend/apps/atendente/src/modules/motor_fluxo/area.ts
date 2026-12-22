// Checagem de área do último endereço quando a loja resolve a entrega por área (raio ou polígono),
// inclusive a loja mista (bairro e raio) em "Por distância". Nela `zonasBairros` vai vazio e o
// bloqueio por bairro não age; aqui o endereço é casado com TODAS as zonas, como o pedido faz.
import type { ClienteMapas } from '@whaviso/shared/clientes'
import type { Executor } from '@whaviso/shared/db'
import { escolherZona, normalizarBairro } from '@whaviso/shared/zonas'
import { montarConsulta } from './efeitos'
import { lerCobrancaDaLoja, lerEnderecoParaZona, lerZonas } from './repo_leitura'
import { geocodificarComCache } from './geocache'
import { gravarPontoDoEndereco } from './repo_escrita'

/**
 * true só quando há certeza: nenhuma zona casa com o endereço. Sem ponto (nem salvo, nem achado pelo
 * geocodificador) e sem bairro igual ao de uma zona, não há como decidir: devolve false e a taxa
 * continua com `resolverZona` ao criar o pedido.
 */
export async function enderecoForaDeTodaZona(
  tx: Executor,
  lojaId: string,
  enderecoId: string,
  mapas: ClienteMapas | null | undefined,
  digitado = false,
): Promise<boolean> {
  const endereco = await lerEnderecoParaZona(tx, lojaId, enderecoId)
  if (!endereco) return false
  const zonas = await lerZonas(tx, lojaId)
  if (zonas.length === 0) return false
  const { modo, cidade, uf } = await lerCobrancaDaLoja(tx, lojaId)

  const bairroNorm = endereco.bairro ? normalizarBairro(endereco.bairro) : null
  const porBairro = zonas.some((z) => z.tipo === 'bairro' && z.bairro !== null && bairroNorm !== null && normalizarBairro(z.bairro) === bairroNorm)
  let { lat, lng } = endereco
  if ((lat === null || lng === null) && mapas) {
    const consulta = montarConsulta({ ...endereco, cidade: endereco.cidade ?? cidade, uf: endereco.uf ?? uf })
    const r = consulta ? await geocodificarComCache(lojaId, mapas, consulta) : null
    if (r?.ok) {
      lat = r.valor.lat
      lng = r.valor.lng
      await gravarPontoDoEndereco(tx, lojaId, enderecoId, lat, lng)
    }
  }
  const temPonto = lat !== null && lng !== null
  // Endereço digitado com geocodificador ativo: sem ponto e sem bairro de zona não dá para cobrar,
  // então não segue com taxa zero (cida-r16-002). O último endereço continua só sem certeza (false).
  if (!temPonto && !porBairro) return digitado && !!mapas
  return escolherZona(zonas, { bairro: endereco.bairro, lat, lng }, modo) === null
}

/**
 * Loja mista: o cliente digita o bairro dentro da rua ("Rua Doutor Zuquim 100, Limão"), e a loja
 * não pergunta o bairro. Devolve o bairro de zona por bairro citado no texto, ou null (cida-r16-001).
 */
export function bairroDeZonaNoTexto(zonas: ReadonlyArray<{ tipo: string; bairro: string | null }>, textoRua: string): string | null {
  const alvo = ` ${normalizarBairro(textoRua).replace(/[^\p{L}\p{N}]+/gu, ' ')} `
  let achado: string | null = null
  for (const z of zonas) {
    if (z.tipo !== 'bairro' || !z.bairro) continue
    const nome = normalizarBairro(z.bairro).replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
    if (nome && alvo.includes(` ${nome} `) && (achado === null || z.bairro.length > achado.length)) achado = z.bairro
  }
  return achado
}
