// Guarda o token do convite enquanto a pessoa faz login: o link /convite/:token manda para /entrar,
// e depois do login o app volta para o aceite. sessionStorage: some ao fechar a aba.
const CHAVE = 'whaviso:convite-pendente'

export function guardarConvitePendente(token: string): void {
  try {
    sessionStorage.setItem(CHAVE, token)
  } catch {
    /* storage indisponivel: a pessoa reabre o link depois de logar */
  }
}

export function lerConvitePendente(): string | null {
  try {
    return sessionStorage.getItem(CHAVE)
  } catch {
    return null
  }
}

export function limparConvitePendente(): void {
  try {
    sessionStorage.removeItem(CHAVE)
  } catch {
    /* sem storage, nada a limpar */
  }
}
