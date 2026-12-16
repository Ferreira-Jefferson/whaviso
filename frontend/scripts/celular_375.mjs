#!/usr/bin/env node
// Confere as telas principais da operacao em 375 px (iPhone SE/mini) num navegador de verdade,
// com o harness de QA (dados fake, sem backend). Por tela, falha se:
//   1) a pagina rola na horizontal (scrollWidth > 375), ou algum elemento passa da borda direita;
//   2) nenhum botao principal fica a vista no primeiro quadro (sem rolar).
// Uso (de dentro de frontend/):
//   npx vite --mode qa --port 5291 --strictPort &
//   node scripts/celular_375.mjs [--base http://127.0.0.1:5291] [--out <pasta de prints>]
// Playwright vem do pacote global (`npm i -g playwright`). Sai com codigo 1 se alguma tela falhar.
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import path from 'node:path'

const require = createRequire(import.meta.url)
function carregar() {
  try { return require('playwright') } catch { /* tenta o global */ }
  return require(path.join(execSync('npm root -g', { encoding: 'utf8' }).trim(), 'playwright'))
}
const { chromium } = carregar()

const args = process.argv.slice(2)
const pega = (nome, padrao) => (args.includes(nome) ? args[args.indexOf(nome) + 1] : padrao)
const base = pega('--base', 'http://127.0.0.1:5291')
const saida = pega('--out', '')
if (saida) mkdirSync(saida, { recursive: true })

// Telas da operacao do dia (menu fixo no celular e as mais usadas na rua).
const TELAS = [
  'pedidos', 'conversas', 'cozinha', 'despacho', 'salao', 'caixa', 'cardapio', 'clientes', 'dashboard',
  'relatorios', 'pagamentos', 'contas-a-pagar', 'motoboys', 'lojas', 'estoque', 'promocoes', 'canais',
]
const LARGURA = 375

let navegador
for (const opcao of [{}, { channel: 'chrome' }, { channel: 'msedge' }]) {
  try { navegador = await chromium.launch({ headless: true, ...opcao }); break } catch { /* proximo */ }
}
if (!navegador) { console.error('Nenhum navegador abriu.'); process.exit(2) }

const ctx = await navegador.newContext({ viewport: { width: LARGURA, height: 667 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
const pagina = await ctx.newPage()
const erros = []
pagina.on('pageerror', (e) => erros.push(String(e)))

let falhas = 0
for (const tela of TELAS) {
  erros.length = 0
  await pagina.goto(`${base}/qa.html?tela=${tela}`, { waitUntil: 'networkidle' })
  await pagina.waitForTimeout(1200)
  const r = await pagina.evaluate((largura) => {
    const doc = document.documentElement
    const visivel = (el) => {
      const b = el.getBoundingClientRect()
      const cs = getComputedStyle(el)
      return b.width > 0 && b.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'
    }
    // Elementos fora da borda direita, ignorando os que ficam dentro de um contêiner que rola sozinho.
    const passam = []
    for (const el of document.body.querySelectorAll('*')) {
      if (!visivel(el)) continue
      const b = el.getBoundingClientRect()
      if (b.right <= largura + 1) continue
      let pai = el.parentElement, rolaSozinho = false
      while (pai && pai !== document.body) {
        const ox = getComputedStyle(pai).overflowX
        if (['auto', 'scroll', 'hidden', 'clip'].includes(ox) && pai.getBoundingClientRect().right <= largura + 1) { rolaSozinho = true; break }
        pai = pai.parentElement
      }
      if (!rolaSozinho && getComputedStyle(el).position !== 'fixed') passam.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} "${(el.textContent || '').trim().slice(0, 30)}"`)
    }
    const raiz = document.querySelector('main') ?? document.body
    const botoes = [...raiz.querySelectorAll('button, [role=radio], [role=tab], a[role=button], label:has(input[type=radio]), [aria-pressed], [aria-checked]')]
      .filter((b) => visivel(b))
    const aVista = botoes.filter((b) => { const r = b.getBoundingClientRect(); return r.top >= 0 && r.bottom <= window.innerHeight && r.left >= 0 && r.right <= largura + 1 })
    return {
      rolaLado: doc.scrollWidth > largura,
      scrollWidth: doc.scrollWidth,
      passam: passam.slice(0, 5),
      botoesAVista: aVista.length,
      exemplo: aVista.slice(0, 3).map((b) => (b.textContent || b.getAttribute('aria-label') || '').trim().slice(0, 24)),
    }
  }, LARGURA)
  const problemas = []
  if (r.rolaLado) problemas.push(`rola na horizontal (scrollWidth ${r.scrollWidth})`)
  if (r.passam.length) problemas.push(`passam da borda: ${r.passam.join(' | ')}`)
  if (r.botoesAVista === 0) problemas.push('nenhum botao a vista sem rolar')
  if (erros.length) problemas.push(`erro de pagina: ${erros[0]}`)
  if (saida) await pagina.screenshot({ path: path.join(saida, `${tela}.png`) })
  if (problemas.length) { falhas++; console.log(`FALHA ${tela}: ${problemas.join('; ')}`) }
  else console.log(`ok    ${tela} (botoes a vista: ${r.exemplo.join(', ')})`)
}
await navegador.close()
console.log(falhas ? `\n${falhas} tela(s) com problema em ${LARGURA} px` : `\nTodas as ${TELAS.length} telas cabem em ${LARGURA} px`)
process.exit(falhas ? 1 : 0)
