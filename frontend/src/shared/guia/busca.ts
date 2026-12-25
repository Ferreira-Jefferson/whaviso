// Busca do Guia: entende a pergunta escrita do jeito da pessoa ("como fecho o caixa?"), sem IA.
// Compara o começo das palavras, então "fecho", "fechar" e "fechamento" se encontram.
import type { TarefaGuia, TelaMenu } from './tipos'

const VAZIAS = new Set(
  'a o as os um uma uns umas de do da dos das no na nos nas em e ou para pra pro por com que se eu meu minha como faz faco fazer posso consigo quero queria preciso onde fica vejo ver qual quais quando tem isso este esta esse essa ao'.split(' '),
)

export function palavrasDe(texto: string): string[] {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((p) => p.length > 1 && !VAZIAS.has(p))
}

function parecidas(a: string, b: string): boolean {
  const menor = Math.min(a.length, b.length)
  let i = 0
  while (i < menor && a[i] === b[i]) i++
  return a === b || i >= Math.max(3, menor - 1)
}

/** Pontos do texto para a pergunta: 0 quando menos da metade das palavras aparece. */
function pontos(pergunta: readonly string[], forte: string, fraco: string): number {
  const fortes = palavrasDe(forte)
  const fracas = palavrasDe(fraco)
  let soma = 0
  let achadas = 0
  for (const p of pergunta) {
    const valor = fortes.some((w) => parecidas(p, w)) ? 3 : fracas.some((w) => parecidas(p, w)) ? 2 : 0
    if (valor > 0) achadas++
    soma += valor
  }
  return achadas * 2 < pergunta.length ? 0 : soma
}

function ordenar<T>(itens: readonly T[], nota: (item: T) => number): T[] {
  return itens
    .map((item) => ({ item, n: nota(item) }))
    .filter((r) => r.n > 0)
    .sort((a, b) => b.n - a.n)
    .map((r) => r.item)
}

export function buscar(pergunta: string, tarefas: readonly TarefaGuia[], telas: readonly TelaMenu[]) {
  const p = palavrasDe(pergunta)
  if (p.length === 0) return { tarefas: [], telas: [] }
  return {
    tarefas: ordenar(tarefas, (t) => pontos(p, t.titulo, `${t.palavras} ${t.tela}`)).slice(0, 5),
    telas: ordenar(telas, (t) => pontos(p, t.rotulo, t.descricao)).slice(0, 3),
  }
}
