// Validação do formulário manual de conexão do número, antes de enviar à api.
// Os IDs da Meta são só dígitos (cerca de 15 a 16). O código é um texto longo, sem espaços.
// Cada função devolve a mensagem para o dono, ou undefined quando o valor está certo.

const SO_DIGITOS = /^\d+$/

export function erroIdMeta(valor: string, nome: string): string | undefined {
  const v = valor.trim()
  if (v.length === 0) return `Preencha o ${nome}.`
  if (!SO_DIGITOS.test(v)) return `O ${nome} tem só números. Copie de novo, sem letras, espaços nem traços.`
  if (v.length < 10 || v.length > 20) return `O ${nome} costuma ter de 10 a 20 números. Confira se copiou inteiro.`
  return undefined
}

export function erroCodigoMeta(valor: string): string | undefined {
  const v = valor.trim()
  if (v.length === 0) return 'Cole o código de autorização que o Facebook mostrou.'
  if (/\s/.test(v)) return 'O código não tem espaços. Copie de novo, sem as quebras de linha.'
  if (v.length < 10) return 'O código parece curto demais. Copie o código inteiro.'
  return undefined
}
