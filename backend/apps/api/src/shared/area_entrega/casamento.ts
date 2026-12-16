// Casamento de um endereço com a zona de entrega. Fica em shared porque o módulo zonas_entrega
// (resolver) e o módulo pedidos (pedido lançado à mão) precisam da mesma regra, e módulo não
// importa módulo. A regra pura mora em @whaviso/shared/zonas (o atendente usa a mesma): a loja
// escolhe se cobra pelo bairro (padrão) ou pela distância (polígono e raio vencem o bairro).
import { consultar, consultarUm, sql, type Executor } from '@whaviso/shared/db'
import { escolherZona, type ModoCobrancaZona, type ZonaCasavel } from '@whaviso/shared/zonas'

export { escolherZona, type ModoCobrancaZona, type ZonaCasavel }

/** Como a loja cobra a entrega. Loja sem linha cai no padrão (bairro). */
export async function modoCobrancaDaLoja(ex: Executor, lojaId: string): Promise<ModoCobrancaZona> {
  const l = await consultarUm<{ zona_cobranca: string }>(
    ex,
    sql`select zona_cobranca from public.lojas where id = ${lojaId}`,
  )
  return l?.zona_cobranca === 'distancia' ? 'distancia' : 'bairro'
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
  return escolherZona(ativas, e, await modoCobrancaDaLoja(ex, lojaId))
}
