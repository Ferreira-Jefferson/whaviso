// Contraste (WCAG 2) das cores de texto sobre os fundos reais do design system.
// Uso: node contraste.cjs
const F={cartao:'#ffffff',papel:'#faf7f0',papel2:'#f3eee3',salviaClaro:'#dceae0',ambarClaro:'#f6ebd7',douradoClaro:'#f3e7c9',barroClaro:'#f8ece7'}
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16))
const hex=c=>'#'+c.map(v=>Math.round(v).toString(16).padStart(2,'0')).join('')
const mix=(f,a,bg)=>hex(rgb(f).map((v,i)=>v*a+rgb(bg)[i]*(1-a)))
const L=h=>{const [r,g,b]=rgb(h).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*r+.7152*g+.0722*b}
const cr=(a,b)=>{const [x,y]=[L(a),L(b)].sort((p,q)=>q-p);return (x+.05)/(y+.05)}
const trunc=n=>Math.floor(n*100)/100
const base=['cartao','papel','papel2']
const tint=(cor,al,nome)=>al.flatMap(a=>base.map(b=>[`${nome}/${a*100} sobre ${b}`,mix(cor,a,F[b])]))
const G={
 ambar:{cores:['#b97e22','#8a5d14'],fundos:[...base.map(b=>[b,F[b]]),['ambarClaro',F.ambarClaro],...tint('#b97e22',[.1],'ambar')]},
 dourado:{cores:['#b8860b','#7d5a06'],fundos:[...base.map(b=>[b,F[b]]),['douradoClaro',F.douradoClaro]]},
 verde:{cores:['#3e7c5b','#2f6349','#37704f','#376f51','#356c4f','#34694d'],fundos:[...base.map(b=>[b,F[b]]),['salviaClaro',F.salviaClaro],...tint('#3e7c5b',[.1,.15],'folha')]},
 barro:{cores:['#a4543f','#9b4f3b','#984d3a','#964c39','#944b38','#8f4836','#7c3a29'],fundos:[...base.map(b=>[b,F[b]]),['ambarClaro',F.ambarClaro],['douradoClaro',F.douradoClaro],['barroClaro',F.barroClaro],...tint('#a4543f',[.05,.08,.1,.15],'barro')]},
 borda:{cores:['#e5decf','#8f8674'],fundos:base.map(b=>[b,F[b]])},
 exemplo:{cores:[mix('#5c6b62',.6,'#ffffff'),mix('#5c6b62',.9,'#ffffff')],fundos:[['cartao',F.cartao]]},
}
for(const [n,g] of Object.entries(G)){console.log('== '+n+'  '+g.cores.join(' '));for(const [nome,bg] of g.fundos)console.log('  '+nome.padEnd(24)+bg+'  '+g.cores.map(c=>trunc(cr(c,bg)).toFixed(2)).join('  '))}
