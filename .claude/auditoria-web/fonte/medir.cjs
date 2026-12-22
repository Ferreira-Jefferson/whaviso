// Mede 51 rotas do front em uma largura (node medir.cjs 1440|820|390). Precisa do laboratório local no ar em FRONT
// e de uma pasta shots/ ao lado deste arquivo. Grava res-<largura>.json.
const {execSync}=require('child_process'),path=require('path'),fs=require('fs')
const {chromium}=require(path.join(execSync('npm root -g').toString().trim(),'playwright'))
const FRONT='http://localhost:5283', DIR=__dirname
const W=+process.argv[2]
const vp={1440:[1440,900,false],820:[820,1180,true],390:[390,844,true]}[W]
const painel=['pedidos','conversas','cozinha','despacho','salao','caixa','cardapio','estoque','clientes','campanhas','promocoes','fidelidade','avaliacoes','dashboard','relatorios','pagamentos','custos','contas-a-pagar','acerto-motoboy','fiscal','fatura','lojas','agendamento','pessoas','equipe','motoboys','canais','llm','onboarding','suporte']
const consoleR=['painel','usuarios','numeros','templates','suporte','cobranca','planos','funil','acessos','acessos-login','lgpd','evals','configuracoes'].map(x=>'plataforma/'+x)
const publico=['','entrar','politica-de-privacidade','termos-de-uso','exclusao-de-dados','convite/token-inexistente','motoboy/token-inexistente','rota-que-nao-existe']
const gis=(email,name)=>`(()=>{let cfg;const b=o=>btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\\+/g,'-').replace(/\\//g,'_').replace(/=+$/,'');window.google={accounts:{id:{initialize(c){cfg=c},renderButton(p){const e=document.createElement('button');e.type='button';e.id='gis-lab';e.textContent='x';e.style.cssText='position:absolute;inset:0;opacity:0;z-index:5';e.onclick=()=>cfg.callback({credential:b({alg:'none'})+'.'+b({email:'${email}',name:'${name}'})+'.x'});if(getComputedStyle(p).position==='static')p.style.position='relative';p.appendChild(e)},prompt(){},cancel(){},disableAutoSelect(){}}}}})();`
function sonda(){
 const vis=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>1&&r.height>1&&s.visibility!=='hidden'&&+s.opacity>0.05&&!e.closest('[inert],[aria-hidden="true"]')}
 const nome=e=>(e.getAttribute('aria-label')||e.innerText||e.getAttribute('placeholder')||e.type||'').trim().replace(/\s+/g,' ').slice(0,40)
 const desc=e=>e.tagName.toLowerCase()+' "'+nome(e)+'" '+Math.round(e.getBoundingClientRect().width)+'x'+Math.round(e.getBoundingClientRect().height)
 const vw=document.documentElement.clientWidth
 const o={overflowX:Math.max(0,document.documentElement.scrollWidth-vw),largos:[],cortados:[],p24:[],p44:[],fonte16:[],semNome:[],labelSolto:[],contraste:[],miudo:0,interativos:0,rolagemInterna:[]}
 for(const e of document.querySelectorAll('body *')){
  if(!vis(e))continue
  const r=e.getBoundingClientRect(),s=getComputedStyle(e)
  if(o.overflowX&&r.right>vw+1&&o.largos.length<5)o.largos.push(e.tagName+'.'+String(e.className).slice(0,60))
  if(e.scrollWidth>e.clientWidth+2&&e.clientWidth>20){ if(/auto|scroll/.test(s.overflowX)){ if(o.rolagemInterna.length<5)o.rolagemInterna.push(e.tagName+' +'+(e.scrollWidth-e.clientWidth)+' '+String(e.className).slice(0,50))} else if(s.overflowX==='hidden'&&e.innerText&&!e.querySelector('input,select')){ if(o.cortados.length<8)o.cortados.push({t:e.innerText.trim().slice(0,40),e:s.textOverflow==='ellipsis'})}}
  const proprio=[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim().length>1)
  if(proprio){
   const fs_=parseFloat(s.fontSize); if(fs_<12)o.miudo++
   const rgb=c=>{const m=c.match(/[\d.]+/g);if(!m)return null;if(c.startsWith('rgb'))return[+m[0],+m[1],+m[2],m[3]===undefined?1:+m[3]];const cv=document.createElement('canvas');cv.width=cv.height=1;const x=cv.getContext('2d');x.fillStyle=c;x.fillRect(0,0,1,1);const d=x.getImageData(0,0,1,1).data;return[d[0],d[1],d[2],d[3]/255]}
   let pilha=[],p=e,op=1;while(p){const st=getComputedStyle(p);const c=rgb(st.backgroundColor);if(c&&c[3]>0)pilha.push(c);if(c&&c[3]>=1)break;p=p.parentElement}
   let bg=[250,247,240];for(const c of pilha.reverse())bg=bg.map((v,i)=>c[i]*c[3]+v*(1-c[3]))
   const f=rgb(s.color);if(f){const fc=bg.map((v,i)=>f[i]*f[3]+v*(1-f[3]));const L=c=>{const a=c.map(v=>v/255).map(v=>v<=.03928?v/12.92:((v+.055)/1.055)**2.4);return .2126*a[0]+.7152*a[1]+.0722*a[2]};const x=L(fc),y=L(bg),cr=(Math.max(x,y)+.05)/(Math.min(x,y)+.05);const grande=fs_>=24||(fs_>=18.66&&+s.fontWeight>=700);if(cr<(grande?3:4.5)&&!e.closest('button:disabled,[aria-disabled=true]'))o.contraste.push({t:e.innerText.trim().slice(0,30),r:+cr.toFixed(2),cor:s.color,px:fs_})}
  }
 }
 for(const e of document.querySelectorAll('button,a[href],input:not([type=hidden]),select,textarea,[role=button],[role=tab],[role=switch],summary')){
  if(!vis(e)||e.disabled||e.id==='gis-lab')continue
  if(e.matches('a')&&getComputedStyle(e).display==='inline'&&e.parentElement.innerText.trim().length>e.innerText.trim().length+5)continue
  let alvo=e;if(/checkbox|radio/.test(e.type||''))alvo=e.closest('label')||e
  const r=alvo.getBoundingClientRect();o.interativos++
  if(r.width<24||r.height<24)o.p24.push(desc(e))
  if(r.width<44||r.height<44)o.p44.push(desc(e))
  if(e.matches('input,select,textarea')&&!/checkbox|radio|range|file|color/.test(e.type||'')&&parseFloat(getComputedStyle(e).fontSize)<16)o.fonte16.push(nome(e))
  if(e.matches('input,select,textarea')){if(!(e.labels&&e.labels.length)&&!e.getAttribute('aria-label')&&!e.getAttribute('aria-labelledby'))o.semNome.push(desc(e))}
 }
 for(const l of document.querySelectorAll('label[for]'))if(vis(l)&&!l.control)o.labelSolto.push(l.innerText.trim().slice(0,30))
 o.h1=[...document.querySelectorAll('h1')].filter(vis).length;o.main=document.querySelectorAll('main').length;o.titulo=document.title
 o.texto=document.body.innerText.slice(0,200).replace(/\s+/g,' ')
 o.altura=document.documentElement.scrollHeight
 return o
}
function mascarar(){
 const re=[[/\+?\d{2}\s?\(?\d{2}\)?\s?9?\d{4}[-\s]?\d{4}|\(\d{2}\)\s?9?\d{4}-?\d{4}/g,'(••) •••••-••••'],[/[\w.+-]+@[\w-]+\.[\w.]+/g,'••••@••••'],[/\d{3}\.\d{3}\.\d{3}-\d{2}|\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}/g,'•••']]
 const w=document.createTreeWalker(document.body,4);let n;while(n=w.nextNode()){let t=n.textContent;for(const[a,b]of re)t=t.replace(a,b);if(t!==n.textContent)n.textContent=t}
 for(const i of document.querySelectorAll('input,textarea')){for(const[a,b]of re)if(i.value&&a.test(i.value))i.style.filter='blur(5px)'}
}
;(async()=>{
 const br=await chromium.launch();const out=[]
 const perfis=[['pub',null,null,publico],['cida','cida@marmitariadacida.lab','Cida',painel],['adm','helena@whaviso.lab','Helena',consoleR]]
 for(const[p,email,nome,rotas]of perfis){
  const ctx=await br.newContext({viewport:{width:vp[0],height:vp[1]},hasTouch:vp[2],isMobile:vp[2],locale:'pt-BR',timezoneId:'America/Sao_Paulo'})
  await ctx.route('https://accounts.google.com/gsi/client**',r=>r.fulfill({status:200,contentType:'application/javascript',body:gis(email||'x@x.lab',nome||'x')}))
  const pg=await ctx.newPage();let erros=[]
  pg.on('console',m=>{if(m.type()==='error')erros.push(m.text().slice(0,200))})
  pg.on('pageerror',e=>erros.push('pageerror '+e.message.slice(0,200)))
  pg.on('response',r=>{if(r.status()>=400)erros.push('HTTP '+r.status()+' '+r.url().replace(/^https?:\/\/[^/]+/,'').replace(/[0-9a-f-]{36}/g,':id'))})
  if(email){await pg.goto(FRONT+'/entrar');await pg.locator('#gis-lab').click({force:true,timeout:20000});await pg.waitForURL(u=>!u.pathname.startsWith('/entrar'),{timeout:20000});await pg.waitForTimeout(1500)}
  if(email)for(const r of rotas){await pg.evaluate(u=>{history.pushState({},'',u);dispatchEvent(new PopStateEvent('popstate'))},'/'+r);await pg.waitForTimeout(1800)}
  for(const r of rotas){
   erros=[]
   try{
    if(email)await pg.evaluate(u=>{history.pushState({},'',u);dispatchEvent(new PopStateEvent('popstate'))},'/'+r);else await pg.goto(FRONT+'/'+r,{waitUntil:'domcontentloaded'})
    await pg.waitForTimeout(700)
    const pronto=await pg.waitForFunction(()=>!document.querySelector('.animate-spin,.animate-pulse')&&document.body.innerText.trim().length>20,null,{timeout:25000,polling:250}).then(()=>true,()=>false)
    await pg.waitForTimeout(900)
    const m=await pg.evaluate(sonda)
    const nomeArq=(r||'landing').replace(/\//g,'_')
    await pg.evaluate(mascarar)
    await pg.screenshot({path:`${DIR}/shots/${W}-${p}-${nomeArq}.jpg`,type:'jpeg',quality:70})
    out.push({pronto,p,r,final:new URL(pg.url()).pathname,...m,erros:[...new Set(erros)].slice(0,6)})
   }catch(e){out.push({p,r,falha:e.message.slice(0,200),erros})}
  }
  await ctx.close()
 }
 fs.writeFileSync(`${DIR}/res-${W}.json`,JSON.stringify(out));await br.close();console.log(W,out.length,'rotas')
})()
