// Cache curto do geocodificador: o mesmo endereço é consultado na checagem de área ("Último endereço")
// e de novo ao criar o pedido, em turnos diferentes da mesma conversa. Guarda só resultado ok, em memória
// do processo, por poucos minutos e por loja. Nunca loga a consulta (é endereço do cliente).
import type { ClienteMapas } from '@whaviso/shared/clientes'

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
