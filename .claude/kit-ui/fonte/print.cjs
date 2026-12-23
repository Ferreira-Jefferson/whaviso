// Print de uma tela do laboratório comum, já logado.
//   node .claude/kit-ui/fonte/print.cjs <antes|agora> <rota> <390|820|1440> <pasta-de-saida> [opções]
// Rota sem barra inicial (pedidos, plataforma/suporte). 390 e 820 usam toque.
// Opções:
//   --clicar "<texto ou rótulo>"  repetível, na ordem: abre janela, aba ou menu (aceita "css=..." também)
//   --medir                       imprime rolagem lateral, alvos < 44 px (no toque) e textos com contraste fraco
//   --perfil dono|plataforma      padrão: plataforma se a rota começa com "plataforma", senão dono
//   --email <e-mail>              entra com outro usuário do laboratório (outra loja ou cargo)
//   --sufixo <nome>               acrescenta ao nome do arquivo
// Sai: <pasta>/<antes|agora>-<rota>-<largura>[-sufixo].png. Só leia e abra: não salve nem apague dados.
const { execSync } = require('child_process'), path = require('path'), fs = require('fs'), os = require('os')
// Caminho direto do Playwright global: `npm root -g` custa segundos a cada print.
const global_ = path.join(process.env.APPDATA || '', 'npm/node_modules/playwright')
const { chromium } = require(fs.existsSync(global_) ? global_ : path.join(execSync('npm root -g').toString().trim(), 'playwright'))

const pos = [], cliques = [], op = {}
const a = process.argv.slice(2)
for (let i = 0; i < a.length; i++) {
  if (a[i] === '--clicar') cliques.push(a[++i])
  else if (a[i] === '--medir') op.medir = true
  else if (a[i].startsWith('--')) op[a[i].slice(2)] = a[++i]
  else pos.push(a[i])
}
const [versao, rotaBruta, larg, saida] = pos
const base = { antes: 'http://localhost:5411', agora: 'http://localhost:5412' }[versao]
const vp = { 390: [390, 844, true], 820: [820, 1180, true], 1440: [1440, 900, false] }[larg]
if (!base || rotaBruta === undefined || !vp || !saida) { console.error('uso: print.cjs <antes|agora> <rota> <390|820|1440> <pasta> (veja o cabeçalho)'); process.exit(1) }
// O Git Bash converte "/rota" em caminho do Windows: desfaz.
const rota = rotaBruta.replace(/^[A-Za-z]:[\\/].*?[\\/]Git(?=[\\/]|$)/i, '').replace(/^\/+/, '')
const perfil = op.perfil || (rota.startsWith('plataforma') ? 'plataforma' : 'dono')
const email = op.email || (perfil === 'plataforma' ? 'helena@whaviso.lab' : 'patricia-r12@fornadadoceria.lab')
const sessoes = path.join(os.tmpdir(), 'whaviso-enxame')
const sessao = path.join(sessoes, `${versao}-${email.replace(/[^\w.-]/g, '_')}.json`)

// "Google" falso: o mesmo truque do laboratório de personas.
const gis = `(()=>{let cfg;const b=o=>btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\\+/g,'-').replace(/\\//g,'_').replace(/=+$/,'');window.google={accounts:{id:{initialize(c){cfg=c},renderButton(p){const e=document.createElement('button');e.type='button';e.id='gis-lab';e.textContent='x';e.style.cssText='position:absolute;inset:0;opacity:0;z-index:5';e.onclick=()=>cfg.callback({credential:b({alg:'none'})+'.'+b({email:'${email}',name:'Laboratório'})+'.x'});if(getComputedStyle(p).position==='static')p.style.position='relative';p.appendChild(e)},prompt(){},cancel(){},disableAutoSelect(){}}}}})();`

const pronto = async (p) => {
  await p.waitForTimeout(600)
  await p.waitForFunction(() => !document.querySelector('.animate-spin,.animate-pulse') && document.body.innerText.trim().length > 20, null, { timeout: 30000, polling: 250 })
    .catch(() => console.log('aviso: a tela ainda carregava depois de 30 s'))
  await p.waitForTimeout(900)
}

function medir(toque) {
  const raiz = document.querySelector('dialog[open]') || document.body
  const vis = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && +s.opacity > 0.05 && !e.closest('[inert],[aria-hidden="true"]') }
  const cv = document.createElement('canvas'); cv.width = cv.height = 1
  const cx = cv.getContext('2d', { willReadFrequently: true })
  const rgb = (c) => { cx.clearRect(0, 0, 1, 1); cx.fillStyle = c; cx.fillRect(0, 0, 1, 1); const d = cx.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255] }
  const lum = (c) => { const x = c.map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * x[0] + 0.7152 * x[1] + 0.0722 * x[2] }
  const fracos = [], pequenos = []
  for (const e of raiz.querySelectorAll('*')) {
    if (!vis(e) || ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1)) continue
    if (e.closest('button:disabled,[aria-disabled=true]')) continue
    const s = getComputedStyle(e), pilha = []
    for (let p = e; p; p = p.parentElement) { const c = rgb(getComputedStyle(p).backgroundColor); if (c[3] > 0) pilha.push(c); if (c[3] >= 1) break }
    let fundo = [250, 247, 240]
    for (const c of pilha.reverse()) fundo = fundo.map((v, i) => c[i] * c[3] + v * (1 - c[3]))
    const f = rgb(s.color), frente = fundo.map((v, i) => f[i] * f[3] + v * (1 - f[3]))
    const x = lum(frente), y = lum(fundo), razao = (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
    const px = parseFloat(s.fontSize), grande = px >= 24 || (px >= 18.66 && +s.fontWeight >= 700)
    if (razao < (grande ? 3 : 4.5)) fracos.push(`${razao.toFixed(2)} ${px}px "${e.innerText.trim().slice(0, 30)}"`)
  }
  if (toque) for (const e of raiz.querySelectorAll('button,a[href],input:not([type=hidden]),select,textarea,[role=button],[role=tab],[role=switch],summary')) {
    if (!vis(e) || e.disabled || e.id === 'gis-lab') continue
    if (e.matches('a') && getComputedStyle(e).display === 'inline' && e.parentElement.innerText.trim().length > e.innerText.trim().length + 5) continue
    const r = (/checkbox|radio/.test(e.type || '') ? e.closest('label') || e : e).getBoundingClientRect()
    if (r.width < 43.5 || r.height < 43.5) pequenos.push(`${e.tagName.toLowerCase()} "${(e.getAttribute('aria-label') || e.innerText || e.getAttribute('placeholder') || e.type || '').trim().replace(/\s+/g, ' ').slice(0, 30)}" ${Math.round(r.width)}x${Math.round(r.height)}`)
  }
  const d = document.documentElement
  return { ponteiroGrosso: matchMedia('(pointer: coarse)').matches, rolagemLateral: Math.max(0, d.scrollWidth - d.clientWidth), alvosMenores44: [...new Set(pequenos)], contrasteFraco: [...new Set(fracos)] }
}

;(async () => {
  fs.mkdirSync(sessoes, { recursive: true }); fs.mkdirSync(saida, { recursive: true })
  const br = await chromium.launch()
  try {
    // O token vale 1 h: sessão com mais de 45 min entra de novo.
    const nova = !fs.existsSync(sessao) || Date.now() - fs.statSync(sessao).mtimeMs > 45 * 60e3
    const abrir = async (estado) => {
      const ctx = await br.newContext({ viewport: { width: vp[0], height: vp[1] }, hasTouch: vp[2], isMobile: vp[2], locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', reducedMotion: 'reduce', storageState: estado })
      // Nada sai da máquina: só 127.0.0.1 e localhost; o script do Google é falso.
      await ctx.route((u) => !['127.0.0.1', 'localhost'].includes(u.hostname), (r) =>
        r.request().url().startsWith('https://accounts.google.com/gsi/client') ? r.fulfill({ contentType: 'application/javascript', body: gis }) : r.abort())
      const p = await ctx.newPage()
      p.on('request', (r) => { const u = new URL(r.url()); if (u.protocol.startsWith('http')) hosts.add(u.host) })
      p.on('pageerror', (e) => console.log('erro na página:', e.message.slice(0, 200)))
      return { ctx, p }
    }
    const hosts = new Set()
    const entrar = async (ctx, p) => {
      await p.goto(base + '/entrar', { timeout: 90000 })
      await p.locator('#gis-lab').click({ force: true, timeout: 90000 })
      await p.waitForURL((u) => !u.pathname.startsWith('/entrar'), { timeout: 60000 })
      await p.waitForTimeout(1500)
      await ctx.storageState({ path: sessao + '.' + process.pid }); fs.renameSync(sessao + '.' + process.pid, sessao)
    }
    let { ctx, p } = await abrir(nova ? undefined : sessao)
    if (nova) await entrar(ctx, p)
    await p.goto(base + '/' + rota, { timeout: 90000 }); await pronto(p)
    if (new URL(p.url()).pathname.startsWith('/entrar') && rota !== 'entrar') { await entrar(ctx, p); await p.goto(base + '/' + rota); await pronto(p) }

    for (const alvo of cliques) {
      const dlg = p.locator('dialog[open]').last()
      const onde = (await dlg.count()) ? dlg : p
      const tentativas = alvo.startsWith('css=') ? [p.locator(alvo)] : [
        ...['button', 'tab', 'link', 'menuitem'].map((r) => onde.getByRole(r, { name: alvo, exact: true })),
        onde.getByLabel(alvo, { exact: true }),
        ...['button', 'tab', 'link'].map((r) => onde.getByRole(r, { name: alvo })),
        onde.getByText(alvo),
      ]
      let feito = false
      for (const t of tentativas) {
        const v = t.locator('visible=true')
        if (await v.count()) { await v.first().click({ timeout: 10000 }); feito = true; break }
      }
      if (!feito) { console.log(`!! não achei "${alvo}" para clicar`); process.exitCode = 2; break }
      await pronto(p)
    }

    const nome = [versao, rota.replace(/[^\w-]+/g, '_') || 'inicio', larg, op.sufixo].filter(Boolean).join('-')
    const arq = path.join(saida, nome + '.png')
    const janela = await p.locator('dialog[open]').count()
    // Não use fullPage: no Chromium ele desliga o toque (pointer: coarse vira false) no print e na medição.
    // Para pegar a página inteira, a janela cresce até a altura do conteúdo.
    if (!janela) {
      const altura = await p.evaluate(() => document.documentElement.scrollHeight)
      if (altura > vp[1]) { await p.setViewportSize({ width: vp[0], height: altura }); await p.waitForTimeout(400) }
    }
    await p.screenshot({ path: arq })
    console.log(arq)
    console.log('caminho:', new URL(p.url()).pathname, '| hosts:', [...hosts].join(', '))
    if (op.medir) console.log(JSON.stringify(await p.evaluate(medir, vp[2]), null, 1))
  } finally { await br.close() }
})().catch((e) => { console.error('falhou:', e.message.split('\n')[0]); process.exit(1) })
