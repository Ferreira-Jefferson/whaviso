// QR Code da comanda: identifica o pedido sem ambiguidade quando o motoboy fotografa o papel.
//
// O conteúdo é o id do pedido (uuid), e não o código curto: o código se repete entre lojas e um
// número só do WhatsApp atende várias. O QR não carrega dado do cliente e não autoriza nada: quem
// lê ainda confere se o remetente é motoboy da loja do pedido.
//
// Formato: "WV1:" + 32 hexadecimais maiúsculos. Tudo cabe no modo alfanumérico do QR, o que deixa
// o desenho pequeno (versão 3, 29x29) com correção de erro Q (recupera cerca de 25% de dano).
import qrcode from 'qrcode-generator'

const PREFIXO = 'WV1:'
const CONTEUDO = /^WV1:([0-9A-F]{8})([0-9A-F]{4})([0-9A-F]{4})([0-9A-F]{4})([0-9A-F]{12})$/
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Margem branca exigida pela norma do QR, em módulos. */
const MARGEM = 4

/** Texto gravado no QR da comanda deste pedido. */
export function conteudoQrComanda(pedidoId: string): string {
  if (!UUID.test(pedidoId)) throw new Error('id de pedido inválido para o QR da comanda')
  return PREFIXO + pedidoId.replaceAll('-', '').toUpperCase()
}

/** Id do pedido contido no texto lido, ou null quando o QR não é de uma comanda do Whaviso. */
export function pedidoDoQrComanda(texto: string): string | null {
  const m = CONTEUDO.exec(texto.trim())
  return m ? m.slice(1).join('-').toLowerCase() : null
}

/** Matriz do QR (true = módulo preto), sem a margem. */
export function matrizQrComanda(pedidoId: string): boolean[][] {
  const qr = qrcode(0, 'Q')
  qr.addData(conteudoQrComanda(pedidoId), 'Alphanumeric')
  qr.make()
  const n = qr.getModuleCount()
  return Array.from({ length: n }, (_, l) => Array.from({ length: n }, (_, c) => qr.isDark(l, c)))
}

/** QR em SVG para a comanda HTML. Só formas, sem texto nem script. */
export function svgQrComanda(pedidoId: string, lado = '30mm'): string {
  const matriz = matrizQrComanda(pedidoId)
  const total = matriz.length + MARGEM * 2
  const tracos = matriz
    .flatMap((linha, l) => linha.map((preto, c) => (preto ? `M${c + MARGEM} ${l + MARGEM}h1v1h-1z` : '')))
    .join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${lado}" height="${lado}" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges" role="img" aria-label="QR Code do pedido"><rect width="${total}" height="${total}" fill="#fff"/><path d="${tracos}" fill="#000"/></svg>`
}