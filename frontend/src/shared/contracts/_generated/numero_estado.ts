// GERADO POR scripts/gen_contracts a partir de backend/packages/shared/src/contracts/numero_estado.ts.
// NAO EDITAR A MAO: rode `npm run gen:contracts` no backend.

// Mapa unico do estado do numero de WhatsApp. A api resolve o estado (codigo, rotulo e tom) e o
// front so mostra: ninguem deduz estado a partir de status/verificado em mais de um lugar.
// Importa so `zod` e irmaos (o codegen copia este arquivo para o front).
import { z } from 'zod'
import type { StatusNumero } from './enums'

export const codigoEstadoNumero = z.enum(['ok', 'atencao', 'sem_numero', 'pausado', 'removido'])
export type CodigoEstadoNumero = z.infer<typeof codigoEstadoNumero>

export const tomEstadoNumero = z.enum(['neutro', 'sucesso', 'atencao'])
export type TomEstadoNumero = z.infer<typeof tomEstadoNumero>

/** Estado ja resolvido pela api. */
export const estadoNumero = z.strictObject({
  codigo: codigoEstadoNumero,
  rotulo: z.string(),
  tom: tomEstadoNumero,
})
export type EstadoNumero = z.infer<typeof estadoNumero>

/** A unica tabela de rotulo e tom por codigo de estado. */
export const ESTADOS_NUMERO: Record<CodigoEstadoNumero, EstadoNumero> = {
  ok: { codigo: 'ok', rotulo: 'WhatsApp em dia', tom: 'sucesso' },
  atencao: { codigo: 'atencao', rotulo: 'WhatsApp pede atenção', tom: 'atencao' },
  sem_numero: { codigo: 'sem_numero', rotulo: 'Sem número', tom: 'neutro' },
  pausado: { codigo: 'pausado', rotulo: 'Número pausado', tom: 'atencao' },
  removido: { codigo: 'removido', rotulo: 'Número removido', tom: 'neutro' },
}

export function estadoPorCodigo(codigo: CodigoEstadoNumero): EstadoNumero {
  return ESTADOS_NUMERO[codigo]
}

/** Estado de um numero: conectado e verificado = ok; conectado sem verificar = atencao. */
export function estadoDoNumero(numero: { status: StatusNumero; verificado: boolean } | null): EstadoNumero {
  if (numero === null) return ESTADOS_NUMERO.sem_numero
  if (numero.status === 'pausado') return ESTADOS_NUMERO.pausado
  if (numero.status === 'removido') return ESTADOS_NUMERO.removido
  return numero.verificado ? ESTADOS_NUMERO.ok : ESTADOS_NUMERO.atencao
}

/** Estado de uma conta: o melhor numero conectado manda; sem conectado, pausado vence "sem numero". */
export function estadoDaConta(numeros: { status: StatusNumero; verificado: boolean }[]): EstadoNumero {
  const conectados = numeros.filter((n) => n.status === 'conectado')
  if (conectados.length === 0) {
    return numeros.some((n) => n.status === 'pausado') ? ESTADOS_NUMERO.pausado : ESTADOS_NUMERO.sem_numero
  }
  return conectados.some((n) => n.verificado) ? ESTADOS_NUMERO.ok : ESTADOS_NUMERO.atencao
}
