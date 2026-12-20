// Cache curto do geocodificador: o mesmo endereço é consultado na checagem de área ("Último endereço")
// e de novo ao criar o pedido, em turnos diferentes da mesma conversa. Guarda só resultado ok, em memória
// do processo, por poucos minutos e por loja. Nunca loga a consulta (é endereço do cliente).
import type { ClienteMapas } from '@whaviso/shared/clientes'
import type { Logger } from '@whaviso/shared/logger'

type Resultado = Awaited<ReturnType<ClienteMapas['geocodificar']>>

const TTL_MS = 30 * 60 * 1000
const MAX_ENTRADAS = 500
const guardados = new Map<string, { ate: number; resultado: Resultado }>()

export async function geocodificarComCache(lojaId: string, mapas: ClienteMapas, consulta: string, agora: number = Date.now()): Promise<Resultado> {
  const chave = `${lojaId}|${consulta}`
  const achado = guardados.get(chave)
  if (achado && achado.ate > agora) return achado.resultado
  const resultado = await mapas.geocodificar(consulta)
  if (resultado?.ok) {
    if (guardados.size >= MAX_ENTRADAS) guardados.delete(guardados.keys().next().value as string)
    guardados.set(chave, { ate: agora + TTL_MS, resultado })
  }
  return resultado
}

/** Só para teste. */
export function limparGeocache(): void {
  guardados.clear()
}

/**
 * Prova de uso: loga cada chamada REAL ao geocodificador (a que passou do cache), para contar as
 * chamadas por conversa. Só ids: nunca o endereço, o telefone nem a coordenada (LGPD).
 */
export function comLogGeocodificador<T extends ClienteMapas | null | undefined>(
  mapas: T,
  logger: Logger,
  lojaId: string,
  conversaId: string,
): T {
  if (!mapas) return mapas
  const real = mapas
  const envolvido: ClienteMapas = {
    geocodificar: (endereco) => {
      logger.info({ evento: 'geocodificador.chamada', loja_id: lojaId, conversa_id: conversaId }, 'geocodificador.chamada')
      return real.geocodificar(endereco)
    },
    matriz: (o, d) => real.matriz(o, d),
    rota: (p) => real.rota(p),
  }
  return envolvido as T
}
