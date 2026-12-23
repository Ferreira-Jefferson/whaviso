// Decide o que um clique num vértice do polígono quis dizer. No toque, o vértice tem 44 px de acerto
// (toque.css) para arrastar, mas só o desenho dele remove: a margem adiciona um ponto, como no mapa.

/** Raio do desenho do vértice: metade do ícone de 22 px. */
export const RAIO_VERTICE_PX = 11

interface PontoTela {
  x: number
  y: number
}

/**
 * Índice do vértice cujo desenho recebeu o toque (o mais próximo), ou null quando o toque caiu fora
 * de todos. Olha todos os vértices: a margem de um pode cobrir o desenho do vizinho.
 */
export function verticeTocado(toque: PontoTela, vertices: ReadonlyArray<PontoTela>): number | null {
  let indice: number | null = null
  let menor = RAIO_VERTICE_PX
  vertices.forEach((v, i) => {
    const distancia = Math.hypot(v.x - toque.x, v.y - toque.y)
    if (distancia <= menor) {
      menor = distancia
      indice = i
    }
  })
  return indice
}
