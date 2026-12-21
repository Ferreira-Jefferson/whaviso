// Disposição inicial do mapa. O grafo novo guarda todas as etapas na mesma linha (y igual), e 7
// etapas de 224 px numa linha só obrigam o fitView a encolher o zoom até o texto ficar ilegível.
// Se ninguém arrumou o mapa (todas no mesmo y), quebramos em fileiras de COLUNAS etapas. Se a
// pessoa já arrastou alguma etapa, respeitamos as posições salvas.
export const COLUNAS = 2
export const PASSO_X = 380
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
// Largura do cartão (w-56) e vão entre dois cartões da mesma fileira. O vão é a área do rótulo da
// seta: "Adicionar mais" em 16 px mede ~125 px, então 56 px não bastavam e o texto sumia atrás do cartão.
export const LARGURA_CARTAO = 224
export const VAO_ENTRE_CARTOES = PASSO_X - LARGURA_CARTAO
// Respiro entre a borda do cartão e o rótulo (e entre o rótulo e o cartão seguinte).
export const MARGEM_ROTULO = 4
export const LARGURA_MAXIMA_ROTULO = VAO_ENTRE_CARTOES - 2 * MARGEM_ROTULO
// Altura do rótulo (linha de 16 px com respiro) e distância vertical entre duas saídas do mesmo cartão
// (linha da saída mais o gap de 6 px do cartão). A altura precisa caber nessa distância.
export const ALTURA_ROTULO = 24
export const DISTANCIA_ENTRE_SAIDAS = Math.ceil(TAMANHO_ROTULO_SAIDA * 1.25) + 6

/**
 * Posição do rótulo de uma seta: logo à direita da saída (handle) de origem, dentro do vão entre os
 * cartões, com a borda esquerda do texto em x e o centro vertical em y. Cada saída tem o seu y, então
 * os rótulos de setas do mesmo par de cartões ficam um acima do outro, sem se sobrepor. O rótulo é
 * desenhado numa camada HTML acima dos cartões (EdgeLabelRenderer), nunca no SVG por baixo deles.
 */
export function posicaoRotulo(origem: { x: number; y: number }): { x: number; y: number } {
  return { x: origem.x + MARGEM_ROTULO, y: origem.y }
}
// Minimapa pequeno: o padrão do React Flow (200x150) cobria os nós da fileira de baixo.
export const MINIMAPA = { width: 110, height: 70 }
