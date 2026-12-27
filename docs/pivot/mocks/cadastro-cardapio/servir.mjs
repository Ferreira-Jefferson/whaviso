// Mostra as telas de teste desta pasta em http://127.0.0.1:5285
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'

const TELAS = [
  ['Versao7B', '7B. Novo pedido (implementada)'],
  ['Arvore16A', '16A. Categorias (escolhida)'],
  ['Produto18B', '18B. Preço, uma parte por vez (escolhida)'],
  ['Produto20A', '20A. Lista (recomendada)'],
  ['Produto20B', '20B. Quadros por preço'],
  ['Produto20C', '20C. Escreve como no cardápio'],
]
const INICIO = `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Telas do cadastro</title>
<body style="font:18px sans-serif;margin:40px"><h1>Telas do cadastro</h1>
<ul>${TELAS.map(([a, n]) => `<li style="margin:12px 0"><a href="/ver.html?t=${a}">${n}</a></li>`).join('')}</ul>`

createServer(async (req, res) => {
  const nome = new URL(req.url, 'http://x').pathname.slice(1)
  const html = { 'content-type': 'text/html; charset=utf-8' }
  if (!nome) return res.writeHead(200, html).end(INICIO)
  if (!/^\w+(\.dc)?\.html$/.test(nome)) return res.writeHead(404).end()
  try {
    const corpo = await readFile(new URL(nome, import.meta.url))
    res.writeHead(200, html).end(corpo)
  } catch {
    res.writeHead(404).end()
  }
}).listen(5285, '127.0.0.1', () => console.log('Abra http://127.0.0.1:5285'))