// Tira os recortes de comparação na mesma tela, trocando no navegador só o token da cor do TEXTO
// (e a borda e o texto de exemplo dos campos). Precisa do lab.sh no ar.
// Uso: node capturar.cjs   (FRONT=url e EMAIL=login de uma loja com pedidos de hoje e o entregador Diego)
const {execSync}=require('child_process'),path=require('path'),fs=require('fs')
const {chromium}=require(path.join(execSync('npm root -g').toString().trim(),'playwright'))
const F=process.env.FRONT||'http://localhost:5403',OUT=path.join(__dirname,'img')
const src=fs.readFileSync(path.join(__dirname,'../../auditoria-web/fonte/medir.cjs'),'utf8')
const gis=eval(src.match(/const gis=[\s\S]*?\nfunction sonda/)[0].replace('function sonda','').replace('const gis=',''))
// Cada lado troca só o token da cor no :root. O build é o do HEAD, que já usa o meio-termo.
const tok=(o)=>':root{'+Object.entries(o).map(([k,v])=>`--color-${k}:${v}!important`).join(';')+'}'
const CSS={
 ambar:{original:tok({'ambar-texto':'#b97e22','ambar-numero':'#b97e22'}),escuro:tok({'ambar-texto':'#8a5d14','ambar-numero':'#8a5d14'}),meio:''},
 verde:{original:tok({'folha-texto':'#3e7c5b'}),escuro:tok({'folha-texto':'#2f6349'}),meio:''},
 terroso:{antes:tok({'barro-texto':'#a4543f'}),depois:''},
 campos:{antes:tok({'linha-campo':'#e5decf'})+'::placeholder{color:color-mix(in oklab,#5c6b62 60%,transparent)!important}',depois:''},
}
;(async()=>{
 fs.mkdirSync(OUT,{recursive:true})
 const br=await chromium.launch()
 const ctx=await br.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,locale:'pt-BR',timezoneId:'America/Sao_Paulo',reducedMotion:'reduce'})
 await ctx.route('https://accounts.google.com/gsi/client**',r=>r.fulfill({contentType:'application/javascript',body:gis(process.env.EMAIL||'cida@marmitariadacida.lab','Cida')}))
 const p=await ctx.newPage()
 const ir=async r=>{await p.evaluate(u=>{history.pushState({},'',u);dispatchEvent(new PopStateEvent('popstate'))},r);await p.waitForTimeout(2200)
  // barras fixas (menu de baixo) não podem cobrir o recorte
  await p.addStyleTag({content:'nav.fixed,.fixed.bottom-0{display:none!important}'})}
 const par=async(nome,cor,alvo,folga=0)=>{
  await alvo.scrollIntoViewIfNeeded()
  for(const [lado,css] of Object.entries(CSS[cor])){
   const h=await p.addStyleTag({content:css+'*{transition:none!important;animation:none!important}'})
   await p.waitForTimeout(150)
   const c=await alvo.boundingBox()
   if(folga)await p.screenshot({path:`${OUT}/${nome}-${lado}.png`,fullPage:true,clip:{x:c.x-folga,y:c.y+(await p.evaluate(()=>scrollY))-folga,width:c.width+2*folga,height:c.height+2*folga}})
   else await alvo.screenshot({path:`${OUT}/${nome}-${lado}.png`})
   await h.evaluate(e=>e.remove())
  }
  const b=await alvo.boundingBox();console.log(nome,Math.round(b.width)+'x'+Math.round(b.height))
 }
 await p.goto(F+'/entrar');await p.waitForTimeout(1500)
 await p.locator('main, body').first().locator('svg').first().screenshot({path:`${OUT}/dourado-sino.png`})
 await p.locator('#gis-lab').click({force:true});await p.waitForURL(u=>!u.pathname.startsWith('/entrar'));await p.waitForTimeout(1500)
 // menor caixa (div, li, article) que contém o texto e tem borda arredondada de cartão
 const cartao=(txt)=>p.locator('.rounded-card').filter({hasText:txt}).locator('visible=true').last()

 await ir('/pedidos')
 await par('ambar-pedido','ambar',cartao('Fora da área'))
 await par('terroso-contadores','terroso',p.locator('dl').filter({hasText:'Problemas'}).locator('visible=true').first())
 await ir('/dashboard')
 await par('ambar-dashboard','ambar',cartao('Em andamento'))
 const graf=cartao('Pedidos por hora');await graf.scrollIntoViewIfNeeded();await graf.screenshot({path:`${OUT}/dourado-grafico.png`})
 await ir('/despacho')
 await par('verde-motoboy','verde',p.locator('.rounded-card').filter({hasText:'Diego'}).filter({hasText:'Moto'}).locator('visible=true').last())
 await par('verde-aovivo','verde',p.locator('h1').first().locator('xpath=..'),12)
 await ir('/salao')
 await par('verde-salao','verde',p.locator('dl').filter({hasText:'Livres'}).locator('visible=true').first(),12)
 await ir('/pedidos')
 await p.getByRole('button',{name:'Novo pedido'}).click();await p.waitForTimeout(1500)
 await p.evaluate(()=>document.activeElement.blur())
 await par('campos-pedido','campos',p.locator('dialog[open]').first())
 await p.goto(F+'/motoboy/token-inexistente');await p.waitForTimeout(2000)
 await par('terroso-link','terroso',p.getByRole('alert').first())
 await br.close()
})()
