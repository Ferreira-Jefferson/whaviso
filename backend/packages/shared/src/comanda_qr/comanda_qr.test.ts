import { afterEach, describe, expect, it, vi } from 'vitest'
import qrcode from 'qrcode-generator'
import { conteudoQrComanda, matrizQrComanda, pedidoDoQrComanda, svgQrComanda } from './index'
import { lerComandasDaFoto, type ImagemRgba } from './leitor'

const A = '3f2b8c1e-9d47-4a6b-8e21-0c5d7f9a1b34'
const B = 'a1b2c3d4-e5f6-4789-9abc-def012345678'
const C = '00000000-0000-4000-8000-000000000001'

interface Peca { matriz: boolean[][]; x: number; y: number; modulo: number; graus?: number }

/** Desenha QRs numa "foto" cinza, com giro, sombra e ruído, sem depender de arquivo de imagem. */
function fotografar(largura: number, altura: number, pecas: Peca[], ruido = 0): ImagemRgba {
  const data = new Uint8ClampedArray(largura * altura * 4)
  let semente = 42
  const sorteio = () => ((semente = (semente * 1103515245 + 12345) % 2147483648) / 2147483648 - 0.5) * 2
  for (let y = 0; y < altura; y++) {
    for (let x = 0; x < largura; x++) {
      let tom = 215
      for (const p of pecas) {
        const lado = p.matriz.length * p.modulo
        const rad = ((p.graus ?? 0) * Math.PI) / 180
        const dx = x - p.x, dy = y - p.y
        const u = dx * Math.cos(rad) + dy * Math.sin(rad) + lado / 2
        const v = -dx * Math.sin(rad) + dy * Math.cos(rad) + lado / 2
        if (p.matriz[Math.floor(v / p.modulo)]?.[Math.floor(u / p.modulo)]) tom = 50
      }
      const luz = tom * (1 - 0.35 * (x / largura)) + sorteio() * ruido
      const i = (y * largura + x) * 4
      data[i] = data[i + 1] = data[i + 2] = luz
      data[i + 3] = 255
    }
  }
  return { data, width: largura, height: altura, colorSpace: 'srgb' }
}

function matrizDe(texto: string): boolean[][] {
  const qr = qrcode(0, 'M')
  qr.addData(texto)
  qr.make()
  const n = qr.getModuleCount()
  return Array.from({ length: n }, (_, l) => Array.from({ length: n }, (_, c) => qr.isDark(l, c)))
}

afterEach(() => vi.unstubAllGlobals())

describe('conteúdo do QR da comanda', () => {
  it('ida e volta do id do pedido', () => {
    expect(conteudoQrComanda(A)).toBe('WV1:3F2B8C1E9D474A6B8E210C5D7F9A1B34')
    expect(pedidoDoQrComanda(conteudoQrComanda(A))).toBe(A)
  })

  it.each(['', '123', 'https://exemplo.com', 'WV1:123', 'WV2:3F2B8C1E9D474A6B8E210C5D7F9A1B34', `${A}`])(
    'recusa conteúdo que não é de comanda: %s', (t) => expect(pedidoDoQrComanda(t)).toBeNull(),
  )

  it('recusa id que não é uuid', () => {
    expect(() => conteudoQrComanda('"><script>')).toThrow()
  })

  it('cabe num QR pequeno (29x29) e o SVG só tem formas', () => {
    expect(matrizQrComanda(A)).toHaveLength(29)
    const svg = svgQrComanda(A)
    expect(svg).toMatch(/^<svg /)
    expect(svg).not.toContain('<script')
    expect(svg).not.toContain(A)
  })
})

describe('leitura da foto', () => {
  it('lê sem acessar a rede', async () => {
    const rede = vi.fn(() => { throw new Error('rede proibida') })
    vi.stubGlobal('fetch', rede)
    const r = await lerComandasDaFoto(fotografar(400, 400, [{ matriz: matrizQrComanda(A), x: 200, y: 200, modulo: 6 }]))
    expect(r).toEqual({ pedidoIds: [A], outrosQr: 0 })
    expect(rede).not.toHaveBeenCalled()
  })

  it('lê três comandas tortas, com sombra e ruído, na mesma foto', async () => {
    const r = await lerComandasDaFoto(fotografar(1200, 700, [
      { matriz: matrizQrComanda(A), x: 220, y: 220, modulo: 6, graus: 12 },
      { matriz: matrizQrComanda(B), x: 620, y: 430, modulo: 5, graus: -25 },
      { matriz: matrizQrComanda(C), x: 980, y: 250, modulo: 6, graus: 180 },
    ], 25))
    expect([...r.pedidoIds].sort()).toEqual([A, B, C].sort())
  })

  it('lê mesmo com uma parte do QR rasurada', async () => {
    const m = matrizQrComanda(A).map((l) => [...l])
    for (let l = 13; l < 17; l++) for (let c = 13; c < 17; c++) m[l]![c] = true
    const r = await lerComandasDaFoto(fotografar(400, 400, [{ matriz: m, x: 200, y: 200, modulo: 6 }]))
    expect(r.pedidoIds).toEqual([A])
  })

  it('a mesma comanda duas vezes conta uma só; QR de fora é contado à parte', async () => {
    const r = await lerComandasDaFoto(fotografar(1200, 400, [
      { matriz: matrizQrComanda(A), x: 200, y: 200, modulo: 6 },
      { matriz: matrizQrComanda(A), x: 600, y: 200, modulo: 6 },
      { matriz: matrizDe('https://exemplo.com/cardapio'), x: 1000, y: 200, modulo: 6 },
    ]))
    expect(r).toEqual({ pedidoIds: [A], outrosQr: 1 })
  })

  it('foto sem QR ou arquivo que não é imagem devolve vazio, sem palpite', async () => {
    expect(await lerComandasDaFoto(fotografar(300, 300, [], 30))).toEqual({ pedidoIds: [], outrosQr: 0 })
    expect(await lerComandasDaFoto(new Uint8Array([1, 2, 3, 4]))).toEqual({ pedidoIds: [], outrosQr: 0 })
  })
})