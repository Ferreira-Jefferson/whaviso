// Título da aba do navegador: "Tela · Loja | Whaviso". Vem de ROTAS, então toda tela por loja diz de
// qual loja é, sem cada página lembrar (tema 26).
import { ROTAS } from './rotas'

export function tituloDaAba(pathname: string, nomeLoja: string | null): string {
  const rota = ROTAS.find((r) => pathname === `/${r.caminho}` || pathname.startsWith(`/${r.caminho}/`))
  const partes = [rota?.rotulo, nomeLoja].filter(Boolean)
  return partes.length > 0 ? `${partes.join(' · ')} | Whaviso` : 'Whaviso'
}
