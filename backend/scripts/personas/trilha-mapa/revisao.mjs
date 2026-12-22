// Regras puras da revisão de simplicidade. O gerar.mjs injeta este texto no modelo.html
// (sem a palavra "export"), e o teste importa o mesmo arquivo.
export const TIPOS = ['corrigir', 'simplificar', 'remover', 'ok']

// Estado da implementação: 'feito', 'parcial' ou null.
export const estadoImpl = (r) => (r && r.implementacao && (r.implementacao.estado === 'feito' || r.implementacao.estado === 'parcial') ? r.implementacao.estado : null)

// Conta os tipos e, à parte, os pontos já implementados (feito e parcial).
export const contarRev = (pts) => {
  const c = { corrigir: 0, simplificar: 0, remover: 0, ok: 0, feito: 0, parcial: 0 }
  for (const x of pts) {
    c[x.revisao.tipo]++
    const e = estadoImpl(x.revisao)
    if (e) c[e]++
  }
  return c
}

// Ponto "a mudar": tem tipo diferente de ok e não está feito. O parcial continua a mudar.
export const aMudar = (x) => !!(x && x.revisao && x.revisao.tipo !== 'ok' && estadoImpl(x.revisao) !== 'feito')

// Estado de um tema: todos os pontos feitos = feito; algum feito ou parcial = parcial; senão null.
export const estadoTema = (pts) => {
  const es = pts.map((x) => estadoImpl(x.revisao))
  if (es.length && es.every((e) => e === 'feito')) return 'feito'
  return es.some((e) => e) ? 'parcial' : null
}

// Ícone do selo da revisão. O tipo "ok" mantém o check próprio. Nos outros tipos,
// o ícone do tipo (seta, "!" ou "×") dá lugar a "✓" (feito) ou "½" (parcial) quando há implementação.
export const glifoSelo = (tipo, estado, padrao) => (tipo === 'ok' || !estado ? padrao : estado === 'feito' ? '✓' : '½')

// Cor da borda e do selo. Feito vira azul (o único "concluído"), em qualquer veredito.
// Sem implementação ou parcial, vale a cor do veredito (padrao).
export const corSelo = (tipo, estado, padrao) => (tipo !== 'ok' && estado === 'feito' ? 'var(--concluido)' : padrao)
