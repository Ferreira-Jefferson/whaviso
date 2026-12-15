// Rotulos e helpers de apresentacao da disponibilidade da loja. Nada de regra de negocio:
// a decisao de "aceitando agora" e o modo do atendente sao do servidor; aqui so rotulamos
// dias e faixas de horario. Vive dentro do modulo lojas (a disponibilidade e informacao da loja).

/** Nome completo do dia da semana (0 = domingo ... 6 = sabado), na ordem do contrato. */
export const DIAS_SEMANA = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
] as const

/** Abreviacao de 3 letras do dia da semana (para pilulas estreitas no mobile). */
export const DIAS_CURTOS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const

/** Ordem de exibicao: comeca na segunda-feira e termina no domingo (semana comercial). */
export const ORDEM_DIAS = [1, 2, 3, 4, 5, 6, 0] as const

/**
 * Rotulo de uma faixa "HH:mm as HH:mm". Quando `fecha <= abre` a faixa cruza a meia-noite
 * (ex.: 18:00 as 02:00): marcamos "(dia seguinte)" so para leitura, sem recalcular nada.
 */
export function rotuloFaixa(abre: string, fecha: string): string {
  const cruzaMeiaNoite = fecha <= abre
  return cruzaMeiaNoite ? `${abre} às ${fecha} (dia seguinte)` : `${abre} às ${fecha}`
}

/** Lista de dias (indices 0..6) em texto curto, na ordem comercial. Ex.: "Seg, Ter, Qua". */
export function rotuloDias(dias: readonly number[]): string {
  const presentes = new Set(dias)
  return ORDEM_DIAS.filter((d) => presentes.has(d))
    .map((d) => DIAS_CURTOS[d])
    .join(', ')
}

const PADRAO_ABRE = '09:00'
const PADRAO_FECHA = '18:00'

function minutos(hhmm: string): number {
  const [h = 0, m = 0] = hhmm.split(':').map(Number)
  return h * 60 + m
}

function hhmm(min: number): string {
  return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`
}

/**
 * Sugestão de horário para "Mais um período": nasce depois do fim do último período do dia
 * (3 h de intervalo, 3 h de duração), para não sobrepor e o dono só ajustar. Sem período ativo
 * usa o padrão 09:00 às 18:00. Sem espaço até a meia-noite, cai no padrão e o servidor decide.
 */
export function sugerirProximaFaixa(
  ativas: ReadonlyArray<{ abre: string; fecha: string }>,
): { abre: string; fecha: string } {
  if (ativas.length === 0) return { abre: PADRAO_ABRE, fecha: PADRAO_FECHA }
  if (ativas.some((f) => f.fecha <= f.abre)) return { abre: PADRAO_ABRE, fecha: PADRAO_FECHA }
  const ultimoFim = Math.max(...ativas.map((f) => minutos(f.fecha)))
  const abre = ultimoFim + 180
  if (abre > 22 * 60) return { abre: PADRAO_ABRE, fecha: PADRAO_FECHA }
  return { abre: hhmm(abre), fecha: hhmm(Math.min(abre + 180, 23 * 60 + 59)) }
}
