// A exceção vale só com motivo escrito. eslint-disable não vale para as regras do kit.
import { EXCECAO, MOTIVO_MINIMO, motivoDe } from './comum.mjs'

export default {
  meta: { type: 'problem', docs: { description: 'Exceção do kit sem motivo.' } },
  create(context) {
    return {
      Program() {
        for (const c of context.sourceCode.getAllComments()) {
          if (/eslint-disable[^]*\bkit\//.test(c.value)) {
            context.report({ loc: c.loc, message: 'Não use eslint-disable nas regras do kit. Escreva na linha: kit-excecao: <motivo>.' })
          } else if (EXCECAO.test(c.value) && motivoDe(c).length < MOTIVO_MINIMO) {
            context.report({ loc: c.loc, message: `kit-excecao sem motivo. Escreva o porquê depois dos dois pontos (mínimo ${MOTIVO_MINIMO} letras).` })
          }
        }
      },
    }
  },
}
