import { fileURLToPath } from 'node:url'
// Navegador de persona para o laboratório (só dev). Um processo por persona mantém um
// Chromium com perfil próprio (sessão, localStorage e abas sobrevivem entre comandos).
// O agente da persona dirige a tela por comandos curtos, como um usuário real:
// ver a tela, clicar, preencher, teclar, tirar foto.
//
// O login Google é local: o script do GIS (accounts.google.com/gsi/client) é trocado por
// um seletor de conta que devolve um id_token falso da persona ao app. O resto do app roda
// sem mudança contra a api local e o Supabase Auth local (auth_local.mjs).
//
// Uso (de dentro de backend/):
//   node scripts/personas/navegador.mjs abrir <persona> --email <e-mail> --nome "<nome>" [--celular] [--visivel]
//   node scripts/personas/navegador.mjs <persona> ver               # árvore de acessibilidade + erros novos
//   node scripts/personas/navegador.mjs <persona> clicar "<texto ou seletor>"
//   node scripts/personas/navegador.mjs <persona> preencher "<rótulo ou seletor>" "<valor>"
//   node scripts/personas/navegador.mjs ajuda                       # lista completa
import { createServer } from 'node:http'
import { spawn, execSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'

const ESTADO = resolve(process.env.PERSONAS_ESTADO ?? fileURLToPath(new URL('../../../.claude/personas-qa/estado', import.meta.url)))
const FRONT = process.env.PERSONAS_FRONT ?? 'http://localhost:5173'

const AJUDA = `Comandos (node scripts/personas/navegador.mjs <persona> <comando> ...):
  ver [--completo]            mostra URL, título, a árvore de acessibilidade da aba ativa
                              e os erros novos (console, requisição >= 400) desde o último "ver"
  ir <rota|url>               navega (ex.: ir /pedidos)
  clicar "<alvo>" [n]         alvo = texto visível de botão/link/aba/item, rótulo, ou seletor
                              Playwright (role=button[name="Salvar"], text=..., css=..., #id).
                              n = índice quando há vários (0 = primeiro)
  preencher "<campo>" "<valor>"  campo = rótulo, placeholder ou seletor
  digitar "<texto>"           digita no campo com foco (tecla a tecla)
  teclar <tecla>              Enter, Tab, Escape, ArrowDown...
  selecionar "<campo>" "<opção>"  <select> nativo (por rótulo da opção)
  marcar|desmarcar "<campo>"  checkbox/switch
  enviar-arquivo "<campo>" <caminho>
  rolar [baixo|cima|topo|fim]
  esperar <ms>
  foto [nome]                 screenshot da aba ativa (página inteira); imprime o caminho
  voltar | recarregar
  abas | aba nova [rota] | aba <n>   várias abas (ex.: uma por loja)
  dialogos                    lista os dialogs nativos (alert/confirm) já aceitos
  sonda-api <MÉTODO> <caminho> [--loja <id>] [--corpo '<json>']
                              chama a api (/v1<caminho>) com a sessão da persona; só para o
                              teste de isolamento (o resto do uso é pela tela)
  fechar                      encerra o navegador da persona
Abrir: abrir <persona> --email <e-mail> --nome "<nome>" [--celular] [--visivel]`

const args = process.argv.slice(2)
if (!args[0] || args[0] === 'ajuda' || args[0] === '--help') {
  console.log(AJUDA)
  process.exit(0)
}

function opt(lista, nome) {
  const i = lista.indexOf(nome)
  return i >= 0 ? lista[i + 1] : undefined
}

const dirPersona = (p) => join(ESTADO, 'personas', p)
const arqPorta = (p) => join(dirPersona(p), 'porta')

// ---------- modo daemon ----------
if (args[0] === '_daemon') {
  const [, persona] = args
  const email = opt(args, '--email')
  const nome = opt(args, '--nome')
  const celular = args.includes('--celular')
  const visivel = args.includes('--visivel')
  await daemon({ persona, email, nome, celular, visivel })
} else if (args[0] === 'abrir') {
  const persona = args[1]
  const email = opt(args, '--email')
  const nome = opt(args, '--nome')
  if (!persona || !email || !nome) {
    console.error('uso: abrir <persona> --email <e-mail> --nome "<nome>" [--celular] [--visivel]')
    process.exit(1)
  }
  mkdirSync(dirPersona(persona), { recursive: true })
  if (existsSync(arqPorta(persona))) {
    const ok = await enviar(persona, { acao: 'ping' }).catch(() => null)
    if (ok) { console.log(`navegador de ${persona} já está aberto`); process.exit(0) }
    rmSync(arqPorta(persona), { force: true })
  }
  const log = join(dirPersona(persona), 'daemon.log')
  const filho = spawn(process.execPath, [process.argv[1], '_daemon', ...args.slice(1)], {
    detached: true, stdio: ['ignore', 'ignore', 'ignore'], cwd: process.cwd(),
    env: { ...process.env, PERSONAS_DAEMON_LOG: log },
  })
  filho.unref()
  for (let i = 0; i < 100 && !existsSync(arqPorta(persona)); i++) await new Promise((r) => setTimeout(r, 300))
  if (!existsSync(arqPorta(persona))) { console.error(`falhou ao abrir; veja ${log}`); process.exit(1) }
  console.log(`navegador de ${persona} aberto (${celular(args) ? 'celular' : 'desktop'}). Próximo: ir / e ver.`)
} else {
  const [persona, acao, ...resto] = args
  if (!acao) { console.log(AJUDA); process.exit(1) }
  try {
    const r = await enviar(persona, { acao, args: resto })
    console.log(r)
  } catch (e) {
    console.error(`erro: ${e.message}`)
    process.exit(1)
  }
}

function celular(a) { return a.includes('--celular') }

async function enviar(persona, corpo) {
  const porta = readFileSync(arqPorta(persona), 'utf8').trim()
  const r = await fetch(`http://127.0.0.1:${porta}/cmd`, { method: 'POST', body: JSON.stringify(corpo) })
  const t = await r.text()
  if (!r.ok) throw new Error(t)
  return t
}

function carregarPlaywright() {
  const require = createRequire(import.meta.url)
  try { return require('playwright') } catch { /* global */ }
  const raiz = execSync('npm root -g', { encoding: 'utf8' }).trim()
  return require(join(raiz, 'playwright'))
}

async function daemon({ persona, email, nome, celular, visivel }) {
  const logArq = process.env.PERSONAS_DAEMON_LOG ?? join(dirPersona(persona), 'daemon.log')
  const log = (m) => appendFileSync(logArq, `${new Date().toISOString()} ${m}\n`)
  const diario = (m) => appendFileSync(join(dirPersona(persona), 'diario.log'), `${new Date().toISOString()} ${m}\n`)
  const { chromium, devices } = carregarPlaywright()
  const fotos = join(dirPersona(persona), 'fotos')
  mkdirSync(fotos, { recursive: true })

  const base = celular ? { ...devices['Pixel 7'] } : { viewport: { width: 1440, height: 900 } }
  const ctx = await chromium.launchPersistentContext(join(dirPersona(persona), 'perfil'), {
    ...base, headless: !visivel, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo',
  })

  // Seletor de conta Google local no lugar do GIS.
  const gis = `(() => {
    const conta = ${JSON.stringify({ email, name: nome })};
    const b64 = (o) => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\\+/g,'-').replace(/\\//g,'_').replace(/=+$/,'');
    let cfg = null;
    function seletor() {
      const fundo = document.createElement('div');
      fundo.setAttribute('role','dialog'); fundo.setAttribute('aria-label','Fazer login com o Google');
      fundo.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center;z-index:99999';
      const caixa = document.createElement('div');
      caixa.style.cssText = 'background:#fff;padding:24px;border-radius:12px;font:14px sans-serif;min-width:320px';
      caixa.innerHTML = '<p style="margin:0 0 12px">Escolha uma conta para continuar</p>';
      const bt = document.createElement('button'); bt.type = 'button';
      bt.textContent = 'Continuar como ' + conta.name + ' (' + conta.email + ')';
      bt.style.cssText = 'display:block;width:100%;padding:10px;margin-bottom:8px;cursor:pointer';
      bt.onclick = () => { fundo.remove(); cfg && cfg.callback({ credential: b64({alg:'none'}) + '.' + b64({ email: conta.email, name: conta.name }) + '.x' }); };
      const cancelar = document.createElement('button'); cancelar.type = 'button'; cancelar.textContent = 'Cancelar';
      cancelar.onclick = () => fundo.remove();
      caixa.append(bt, cancelar); fundo.append(caixa); document.body.append(fundo);
    }
    window.google = { accounts: { id: {
      initialize(c) { cfg = c; },
      renderButton(parent) {
        const b = document.createElement('button'); b.type = 'button';
        b.setAttribute('aria-label', 'Fazer login com o Google');
        b.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;z-index:5';
        b.onclick = seletor; if (getComputedStyle(parent).position === 'static') parent.style.position = 'relative';
        parent.appendChild(b);
      },
      prompt() {}, cancel() {}, disableAutoSelect() {},
    } } };
  })();`
  await ctx.route('https://accounts.google.com/gsi/client**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/javascript', body: gis }))

  let paginas = ctx.pages().length ? ctx.pages() : [await ctx.newPage()]
  let ativa = 0
  const erros = []
  const dialogos = []
  const acompanhar = (pg) => {
    pg.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') erros.push(`console.${m.type()}: ${m.text().slice(0, 300)}`) })
    pg.on('pageerror', (e) => erros.push(`pageerror: ${String(e.message).slice(0, 300)}`))
    pg.on('response', async (r) => {
      if (r.status() < 400) return
      let corpo = ''
      try { corpo = (await r.text()).slice(0, 300) } catch { /* sem corpo */ }
      erros.push(`HTTP ${r.status()} ${r.request().method()} ${r.url().replace(/^https?:\/\/[^/]+/, '')} ${corpo}`)
    })
    // Recarregar ou abrir outra URL (goto) fecha a página e o navegador aborta o SSE aberto: não é falha do app.
    pg.on('requestfailed', (r) => r.url().includes('/realtime/stream') && /ERR_ABORTED/.test(r.failure()?.errorText ?? '') ? undefined : erros.push(`falha de rede ${r.method()} ${r.url()} ${r.failure()?.errorText ?? ''}`))
    pg.on('dialog', async (d) => { dialogos.push(`${d.type()}: ${d.message()}`); erros.push(`dialog nativo ${d.type()}: ${d.message()}`); await d.accept() })
  }
  paginas.forEach(acompanhar)
  ctx.on('page', (pg) => { if (!paginas.includes(pg)) { paginas.push(pg); acompanhar(pg) } })

  const pg = () => paginas[ativa]
  // O Git Bash converte "/rota" em "C:/Program Files/Git/rota": desfaz a conversão.
  const desconverter = (s) => s.replace(/^[A-Za-z]:[\\/].*?[\\/]Git(?=[\\/])/, '').replace(/\\/g, '/')
  const url = (s) => { s = desconverter(s); return /^https?:/.test(s) ? s : FRONT + (s.startsWith('/') ? s : `/${s}`) }
  const ehSeletor = (s) => /^(role=|text=|css=|xpath=|internal:|#|\.|\[|\/\/)/.test(s) || /^[a-z]+\[/.test(s)
  async function assentar() {
    await pg().waitForLoadState('networkidle', { timeout: 4000 }).catch(() => {})
    await pg().waitForTimeout(250)
  }
  function alvoClicavel(s, n) {
    const p = pg()
    if (ehSeletor(s)) return p.locator(s).nth(n)
    const nomeExato = { name: s, exact: false }
    return p.getByRole('button', nomeExato)
      .or(p.getByRole('link', nomeExato)).or(p.getByRole('tab', nomeExato))
      .or(p.getByRole('menuitem', nomeExato)).or(p.getByRole('option', nomeExato))
      .or(p.getByRole('checkbox', nomeExato)).or(p.getByRole('radio', nomeExato))
      .or(p.getByRole('switch', nomeExato)).or(p.getByLabel(s, { exact: false }))
      .or(p.getByText(s, { exact: false }))
      .filter({ visible: true }).nth(n)
  }
  function campo(s) {
    const p = pg()
    if (ehSeletor(s)) return p.locator(s).first()
    return p.getByLabel(s, { exact: false }).or(p.getByPlaceholder(s, { exact: false }))
      .or(p.getByRole('textbox', { name: s, exact: false })).or(p.getByRole('combobox', { name: s, exact: false }))
      .or(p.getByRole('spinbutton', { name: s, exact: false }))
      .filter({ visible: true }).first()
  }
  function errosNovos() {
    const lista = erros.splice(0)
    return lista.length ? `\n--- erros novos (${lista.length}) ---\n${lista.slice(0, 25).join('\n')}` : ''
  }

  async function executar({ acao, args: a = [] }) {
    switch (acao) {
      case 'ping': return 'ok'
      case 'ver': {
        await assentar()
        let arvore = await pg().locator('body').ariaSnapshot().catch((e) => `(sem snapshot: ${e.message})`)
        const lim = a.includes('--completo') ? 60000 : 14000
        if (arvore.length > lim) arvore = `${arvore.slice(0, lim)}\n... (cortado; use ver --completo ou rolar)`
        return `URL: ${pg().url()}\nTítulo: ${await pg().title()}\nAba ${ativa + 1}/${paginas.length}\n${arvore}${errosNovos()}`
      }
      case 'ir': await pg().goto(url(a[0] ?? '/'), { waitUntil: 'domcontentloaded' }); await assentar(); return `em ${pg().url()}${errosNovos()}`
      case 'voltar': await pg().goBack(); await assentar(); return `em ${pg().url()}`
      case 'recarregar': await pg().reload(); await assentar(); return `em ${pg().url()}${errosNovos()}`
      case 'clicar': {
        const n = Number(a[1] ?? 0)
        const alvo = alvoClicavel(a[0], n)
        const qtd = await alvo.count().catch(() => 0)
        if (!qtd) return `nada visível bate com "${a[0]}" (índice ${n}). Rode "ver" e use o texto exato ou um seletor role=...`
        await alvo.click({ timeout: 8000 })
        await assentar()
        return `clicou "${a[0]}"; agora em ${pg().url()}${errosNovos()}`
      }
      case 'preencher': {
        const c = campo(a[0])
        if (!(await c.count())) return `campo "${a[0]}" não encontrado. Rode "ver" e use o rótulo exato ou um seletor.`
        await c.fill(a[1] ?? '', { timeout: 8000 })
        return `preencheu "${a[0]}"${errosNovos()}`
      }
      case 'digitar': await pg().keyboard.type(a[0] ?? '', { delay: 20 }); return 'digitou'
      case 'teclar': await pg().keyboard.press(a[0]); await assentar(); return `teclou ${a[0]}${errosNovos()}`
      case 'selecionar': await campo(a[0]).selectOption({ label: a[1] }, { timeout: 8000 }); await assentar(); return `selecionou "${a[1]}"${errosNovos()}`
      case 'marcar': await campo(a[0]).check({ timeout: 8000 }); await assentar(); return `marcou "${a[0]}"${errosNovos()}`
      case 'desmarcar': await campo(a[0]).uncheck({ timeout: 8000 }); await assentar(); return `desmarcou "${a[0]}"${errosNovos()}`
      case 'enviar-arquivo': await campo(a[0]).setInputFiles(a[1]); await assentar(); return `enviou ${a[1]}${errosNovos()}`
      case 'rolar': {
        const d = a[0] ?? 'baixo'
        await pg().evaluate((dir) => {
          if (dir === 'topo') window.scrollTo(0, 0)
          else if (dir === 'fim') window.scrollTo(0, document.body.scrollHeight)
          else window.scrollBy(0, (dir === 'cima' ? -1 : 1) * window.innerHeight * 0.8)
        }, d)
        return `rolou ${d}`
      }
      case 'esperar': await pg().waitForTimeout(Number(a[0] ?? 1000)); return `esperou${errosNovos()}`
      case 'foto': {
        const nome = `${String(Date.now()).slice(-7)}-${(a[0] ?? 'tela').replace(/[^\w-]+/g, '_')}.png`
        const caminho = join(fotos, nome)
        await assentar()
        await pg().screenshot({ path: caminho, fullPage: true })
        return caminho
      }
      case 'abas': return (await Promise.all(paginas.map(async (p, i) => `${i === ativa ? '*' : ' '} ${i + 1}: ${p.url()} | ${await p.title()}`))).join('\n')
      case 'aba': {
        if (a[0] === 'nova') {
          const p = await ctx.newPage()
          if (!paginas.includes(p)) { paginas.push(p); acompanhar(p) }
          ativa = paginas.indexOf(p)
          await p.goto(url(a[1] ?? '/'), { waitUntil: 'domcontentloaded' })
          await assentar()
          return `aba ${ativa + 1} aberta em ${p.url()}`
        }
        const i = Number(a[0]) - 1
        if (!paginas[i]) return `não existe aba ${a[0]}`
        ativa = i
        await paginas[i].bringToFront()
        return `aba ativa: ${i + 1} (${paginas[i].url()})`
      }
      case 'dialogos': return dialogos.join('\n') || '(nenhum)'
      case 'sonda-api': {
        // Como um usuário curioso com o DevTools aberto: chama a api com a PRÓPRIA sessão da
        // persona (lida do localStorage), podendo trocar o x-loja-id. Serve ao teste de isolamento.
        const [metodo = 'GET', caminho = '/', ...r] = a
        const loja = r.includes('--loja') ? r[r.indexOf('--loja') + 1] : null
        const corpo = r.includes('--corpo') ? r[r.indexOf('--corpo') + 1] : null
        const api = process.env.PERSONAS_API_URL ?? 'http://127.0.0.1:3001'
        const chamar = () => pg().evaluate(async ({ metodo, caminho, loja, corpo, api }) => {
          const chave = Object.keys(localStorage).find((k) => k.startsWith('sb-') && k.endsWith('-auth-token'))
          const tk = chave ? JSON.parse(localStorage.getItem(chave)).access_token : null
          if (!tk) return { status: 0, texto: 'sem sessão no navegador (faça login antes)' }
          const h = { Authorization: `Bearer ${tk}` }
          if (loja) h['x-loja-id'] = loja
          if (corpo) h['Content-Type'] = 'application/json'
          const resp = await fetch(api + '/v1' + (caminho.startsWith('/') ? caminho : '/' + caminho), { method: metodo, headers: h, body: corpo ?? undefined })
          return { status: resp.status, texto: (await resp.text()).slice(0, 3000) }
        }, { metodo, caminho: desconverter(caminho), loja, corpo, api })
        let res = await chamar()
        if (res.status === 401) {
          // Sessão vencida numa aba parada: recarregar faz o supabase-js renovar o token.
          await pg().reload({ waitUntil: 'networkidle' }).catch(() => {})
          await pg().waitForTimeout(1500)
          res = await chamar()
        }
        return `HTTP ${res.status}\n${res.texto}`
      }
      case 'fechar': setTimeout(async () => { await ctx.close().catch(() => {}); rmSync(arqPorta(persona), { force: true }); process.exit(0) }, 100); return 'fechando'
      default: return `comando desconhecido: ${acao}\n${AJUDA}`
    }
  }

  const srv = createServer((req, res) => {
    let s = ''
    req.on('data', (c) => (s += c))
    req.on('end', async () => {
      let corpo
      try { corpo = JSON.parse(s) } catch { res.writeHead(400); return res.end('json inválido') }
      try {
        if (corpo.acao !== 'ping') diario(`${corpo.acao} ${JSON.stringify(corpo.args ?? [])}`)
        const r = await executar(corpo)
        res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' })
        res.end(String(r))
      } catch (e) {
        log(`erro em ${corpo.acao}: ${e.message}`)
        res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' })
        res.end(`falhou: ${String(e.message).split('\n').slice(0, 6).join('\n')}${errosNovos()}`)
      }
    })
  })
  srv.listen(0, '127.0.0.1', () => {
    writeFileSync(arqPorta(persona), String(srv.address().port))
    log(`daemon de ${persona} na porta ${srv.address().port}`)
  })
}
