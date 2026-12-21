// Regra de encomenda única: a api (pedido manual) e o atendente (WhatsApp) usam as mesmas funções.
// O horário precisa ser futuro, em até 30 dias e respeitar a antecedência mínima da loja.

/** Encomenda em até 30 dias. */
export const MAX_DIAS_ENCOMENDA = 30

export type AvaliacaoQuando =
  | { ok: true }
  | { ok: false; motivo: 'passado' }
  | { ok: false; motivo: 'distante' }
  | { ok: false; motivo: 'antecedencia'; primeira: Date }

/** Na recusa por antecedência, devolve a primeira hora cheia possível. */
export function avaliarQuando(quando: Date, agora: Date, antecedenciaHoras: number | null): AvaliacaoQuando {
  const t = quando.getTime()
  const n = agora.getTime()
  if (t <= n) return { ok: false, motivo: 'passado' }
  if (t > n + MAX_DIAS_ENCOMENDA * 86_400_000) return { ok: false, motivo: 'distante' }
  if (antecedenciaHoras != null && antecedenciaHoras > 0 && t < n + antecedenciaHoras * 3_600_000) {
    const minimo = n + antecedenciaHoras * 3_600_000
    const primeira = new Date(Math.ceil(minimo / 3_600_000) * 3_600_000)
    return { ok: false, motivo: 'antecedencia', primeira }
  }
  return { ok: true }
}

/** Texto de antecedência para o cliente: "48 horas" ou "2 dias". */
export function textoAntecedencia(horas: number): string {
  return horas >= 24 && horas % 24 === 0
    ? `${horas / 24} ${horas === 24 ? 'dia' : 'dias'}`
    : `${horas} ${horas === 1 ? 'hora' : 'horas'}`
}
