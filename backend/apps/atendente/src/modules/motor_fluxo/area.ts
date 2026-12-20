// Checagem de área do último endereço quando a loja resolve a entrega por área (raio ou polígono),
// inclusive a loja mista (bairro e raio) em "Por distância". Nela `zonasBairros` vai vazio e o
// bloqueio por bairro não age; aqui o endereço é casado com TODAS as zonas, como o pedido faz.
import type { ClienteMapas } from '@whaviso/shared/clientes'
import type { Executor } from '@whaviso/shared/db'
import { escolherZona, normalizarBairro } from '@whaviso/shared/zonas'
import { montarConsulta } from './efeitos'
import { lerCobrancaDaLoja, lerEnderecoParaZona, lerZonas } from './repo_leitura'
import { geocodificarComCache } from './geocache'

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
    }
  }
  const temPonto = lat !== null && lng !== null
  if (!temPonto && !porBairro) return false
  return escolherZona(zonas, { bairro: endereco.bairro, lat, lng }, modo) === null
}
