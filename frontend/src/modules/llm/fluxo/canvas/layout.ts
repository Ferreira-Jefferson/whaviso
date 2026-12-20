// Disposição inicial do mapa. O grafo novo guarda todas as etapas na mesma linha (y igual), e 7
// etapas de 224 px numa linha só obrigam o fitView a encolher o zoom até o texto ficar ilegível.
// Se ninguém arrumou o mapa (todas no mesmo y), quebramos em fileiras de COLUNAS etapas. Se a
// pessoa já arrastou alguma etapa, respeitamos as posições salvas.
export const COLUNAS = 3
export const PASSO_X = 280
export const PASSO_Y = 150
export const ZOOM_MINIMO_LEGIVEL = 0.7

export interface PosicaoNode {
  id: string
  posicao: { x: number; y: number }
}

export function posicoesDoMapa(nodes: PosicaoNode[]): Map<string, { x: number; y: number }> {
  const mapa = new Map<string, { x: number; y: number }>()
  const emUmaLinha = nodes.length > COLUNAS && nodes.every((n) => n.posicao.y === nodes[0]!.posicao.y)
  nodes.forEach((n, i) => {
    mapa.set(
      n.id,
      emUmaLinha
        ? { x: (i % COLUNAS) * PASSO_X, y: Math.floor(i / COLUNAS) * PASSO_Y }
        : { x: n.posicao.x, y: n.posicao.y },
    )
  })
  return mapa
}

// Rótulo das setas (Seguir, Repetir, Encerrar) em corpo legível quando o mapa abre com zoom ~0.7.
export const TAMANHO_ROTULO_SAIDA = 14
// Minimapa pequeno: o padrão do React Flow (200x150) cobria os nós da fileira de baixo.
export const MINIMAPA = { width: 110, height: 70 }
