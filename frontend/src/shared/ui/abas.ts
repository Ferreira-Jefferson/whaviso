/** Teclado do padrão de abas (WAI-ARIA): índice da aba que a tecla pede, ou null se a tecla não é de aba. */
export function proximaAba(tecla: string, atual: number, total: number): number | null {
  if (tecla === 'ArrowRight') return (atual + 1) % total
  if (tecla === 'ArrowLeft') return (atual - 1 + total) % total
  if (tecla === 'Home') return 0
  if (tecla === 'End') return total - 1
  return null
}
