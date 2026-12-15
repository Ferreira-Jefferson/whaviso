// API publica do montador de linha de cardapio (grupos de opcoes + programacao), usado por
// `pedidos` (delivery) e `salao` (comanda). Os modulos nao se importam; ambos consomem este kernel.
export * from './cardapio_leitura'
export * from './montador'
export { lerCardapio } from './ler_cardapio'
