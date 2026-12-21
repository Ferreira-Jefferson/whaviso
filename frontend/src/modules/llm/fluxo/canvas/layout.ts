// Disposição inicial do mapa. O grafo novo guarda todas as etapas na mesma linha (y igual), e 7
// etapas de 224 px numa linha só obrigam o fitView a encolher o zoom até o texto ficar ilegível.
// Se ninguém arrumou o mapa (todas no mesmo y), quebramos em fileiras de COLUNAS etapas. Se a
// pessoa já arrastou alguma etapa, respeitamos as posições salvas.
export const COLUNAS = 3
export const PASSO_X = 280
export const PASSO_Y = 175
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

// Rótulo das setas e das saídas dos cartões (Seguir, Repetir, Encerrar). O mapa abre com zoom ~0.7 a
// 0.8 (fitView), então 16 px em CSS chegam a ~12 px na tela. Com 12 ou 14 px a pessoa via 9 a 11 px.
export const TAMANHO_ROTULO_SAIDA = 16
// Zoom mínimo do fitView vezes o corpo do rótulo: abaixo de 11 px na tela, o texto não se lê.
export const CORPO_MINIMO_NA_TELA = 11
// Vão entre dois cartões da mesma fileira (PASSO_X menos a largura de 224 px do cartão).
export const VAO_ENTRE_CARTOES = 56
export const LARGURA_ROTULO_SETA = 44

/**
 * Posição do rótulo de uma seta. Seta para frente: no meio do caminho, como o React Flow faz.
 * Seta de volta (o destino fica à esquerda da origem): o meio do caminho cai atrás dos cartões e
 * esconde o texto. Aí o rótulo vai para o vão à direita da origem, onde a seta desce.
 */
export function posicaoRotulo(
  origem: { x: number; y: number },
  destino: { x: number; y: number },
  centroPadrao: { x: number; y: number },
): { x: number; y: number } {
  if (destino.x > origem.x) return centroPadrao
  return { x: origem.x + VAO_ENTRE_CARTOES / 2 + 4, y: (origem.y + destino.y) / 2 }
}
// Minimapa pequeno: o padrão do React Flow (200x150) cobria os nós da fileira de baixo.
export const MINIMAPA = { width: 110, height: 70 }
