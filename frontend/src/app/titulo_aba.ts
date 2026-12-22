// Título da aba do navegador: "Tela · Loja | Whaviso". Vem de ROTAS, então toda tela por loja diz de
// qual loja é, sem cada página lembrar (tema 26).
import { ROTAS } from './rotas'
import { NAV_OPERADOR } from './rotas_console'

export function tituloDaAba(pathname: string, nomeLoja: string | null): string {
  const dentro = (base: string) => pathname === base || pathname.startsWith(`${base}/`)
  // No console não há loja: o segundo trecho diz que a aba é do console.
  const console_ = NAV_OPERADOR.find((i) => dentro(`/plataforma/${i.caminho}`))
  const rota = console_ ?? ROTAS.find((r) => dentro(`/${r.caminho}`))
  const partes = [rota?.rotulo, console_ ? 'Console' : nomeLoja].filter(Boolean)
  return partes.length > 0 ? `${partes.join(' · ')} | Whaviso` : 'Whaviso'
}
