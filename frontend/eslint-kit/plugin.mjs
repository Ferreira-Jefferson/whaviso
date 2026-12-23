import comentarios from './comentarios.mjs'
import cor from './cor.mjs'
import copia from './copia.mjs'
import elemento from './elemento.mjs'
import escala from './escala.mjs'
import excecao from './excecao.mjs'
import imitacao from './imitacao.mjs'
import medida from './medida.mjs'
import { regraDeTexto } from './texto.mjs'

export default {
  meta: { name: 'eslint-plugin-kit' },
  processors: { comentarios },
  rules: {
    'cor-solta': cor,
    'medida-solta': medida,
    'cor-de-texto': regraDeTexto(false),
    'elemento-a-mao': elemento,
    'imitacao-de-peca': imitacao,
    'copia-de-peca': copia,
    'excecao-sem-motivo': excecao,
    'cor-de-texto-aviso': regraDeTexto(true),
    'escala-fora-do-kit': escala,
  },
}
