import { ApiError } from './errors'

/**
 * Texto de erro para o dono: nunca mostra "Erro interno" cru. Cada caso diz o que fazer.
 * `acao` completa a frase "Não deu para ... agora" (ex.: "conectar o número").
 */
export function mensagemDeErro(erro: unknown, acao: string): string {
  if (!(erro instanceof ApiError)) return `Não deu para ${acao} agora. Tente de novo em alguns minutos.`
  if (erro.status === 0) return 'Sem conexão com a internet. Confira a conexão e tente de novo.'
  if (erro.isForbidden) return 'Só o dono ou o gerente da loja pode fazer isso.'
  if (erro.isRateLimited) return 'Muitas tentativas seguidas. Espere um minuto e tente de novo.'
  // Servidor sem a configuração: a api já manda a orientação (falar com o suporte).
  if (erro.code === 'configuracao_ausente') return erro.message
  if (erro.status >= 500 && erro.code !== 'meta_indisponivel') {
    return `Não deu para ${acao} agora. Tente de novo em alguns minutos. Se continuar, fale com o suporte do Whaviso.`
  }
  return erro.message
}
