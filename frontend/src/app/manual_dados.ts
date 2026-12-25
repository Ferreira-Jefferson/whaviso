// Dados do manual em PDF: os mesmos textos do Guia e do menu. O PDF sai de `npm run manual:pdf`.
import { CONTEUDO } from '@/shared/guia/catalogo'
import { PADRAO_DA_LOJA } from '@/shared/permissoes'
import { GRUPOS_NAV, ROTAS } from './rotas'

const CARGOS = [
  ['dono', 'Dono'],
  ['gerente', 'Gerente'],
  ['atendente', 'Atendente'],
  ['financeiro', 'Financeiro'],
] as const

function quemPode(permissao: string): string {
  return CARGOS.filter(([cargo]) => (PADRAO_DA_LOJA[cargo] as readonly string[]).includes(permissao))
    .map(([, nome]) => nome)
    .join(', ')
}

export function dadosDoManual() {
  return {
    areas: GRUPOS_NAV.map((g) => ({
      nome: g.rotulo,
      telas: ROTAS.filter((r) => r.grupo === g.id && !r.ocultoNoMenu).map((r) => ({ nome: r.rotulo, descricao: r.descricao })),
    })),
    capitulos: CONTEUDO.map((c) => ({
      nome: c.nome,
      resumo: c.resumo,
      partes: c.partes.map(({ titulo, oQueE, quandoUsar }) => ({ titulo, oQueE, quandoUsar })),
      tarefas: c.tarefas.map((t) => ({
        titulo: t.titulo,
        quem: quemPode(t.permissao),
        passos: t.passos.map(({ texto, seFaltar }) => ({ texto, seFaltar: seFaltar ?? null })),
      })),
    })),
  }
}
