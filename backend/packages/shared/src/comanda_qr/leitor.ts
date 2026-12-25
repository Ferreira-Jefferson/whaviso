// Leitor do QR da comanda: recebe a foto (JPEG, PNG) e devolve os pedidos encontrados nela.
// Determinístico e local: não usa LLM nem serviço externo. Uma foto pode ter várias comandas.
// Fica fora do index para que só quem lê foto carregue o WebAssembly.
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { prepareZXingModule, readBarcodes, type ReaderOptions } from 'zxing-wasm/reader'
import { pedidoDoQrComanda } from './index'

/** Teto de códigos por foto: limita o trabalho com imagem de origem não confiável. */
export const MAX_QR_POR_FOTO = 20

const OPCOES: ReaderOptions = {
  formats: ['QRCode'],
  tryHarder: true,
  tryRotate: true,
  tryInvert: false,
  maxNumberOfSymbols: MAX_QR_POR_FOTO,
}

export interface LeituraComanda {
  /** Ids dos pedidos, sem repetição, na ordem em que foram achados. */
  pedidoIds: string[]
  /** Quantos QR Codes legíveis não eram de comanda do Whaviso (ex.: Pix, cardápio). */
  outrosQr: number
}

/** Pixels crus em RGBA, no formato do ImageData. */
export interface ImagemRgba {
  data: Uint8ClampedArray<ArrayBuffer>
  width: number
  height: number
  colorSpace: 'srgb'
}

let preparo: Promise<void> | null = null

/** Carrega o wasm do pacote instalado. O padrão da biblioteca é buscar numa CDN, o que não queremos. */
function preparar(): Promise<void> {
  preparo ??= (async () => {
    const caminho = createRequire(import.meta.url).resolve('zxing-wasm/reader/zxing_reader.wasm')
    const bytes = await readFile(caminho)
    const wasmBinary = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
    await prepareZXingModule({ overrides: { wasmBinary }, fireImmediately: true })
  })().catch((erro: unknown) => {
    preparo = null // falha de carga não pode travar as próximas leituras
    throw erro
  })
  return preparo
}

/** Lê as comandas da foto. Imagem ilegível ou sem QR devolve lista vazia, nunca um palpite. */
export async function lerComandasDaFoto(foto: Uint8Array | ImagemRgba): Promise<LeituraComanda> {
  await preparar()
  const achados = await readBarcodes(foto as Parameters<typeof readBarcodes>[0], OPCOES)
  const pedidoIds = new Set<string>()
  let outrosQr = 0
  for (const a of achados) {
    if (!a.isValid) continue
    const id = pedidoDoQrComanda(a.text)
    if (id) pedidoIds.add(id)
    else outrosQr += 1
  }
  return { pedidoIds: [...pedidoIds], outrosQr }
}