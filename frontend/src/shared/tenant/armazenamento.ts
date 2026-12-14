// Loja ativa por usuario: so conveniencia (SEC-020: nenhum segredo aqui). Sempre em try/catch;
// o app funciona sem armazenamento.
// Duas camadas: sessionStorage guarda a loja DA ABA (F5 mantem a loja desta aba, mesmo que outra
// aba troque de loja); localStorage guarda a ultima escolha em qualquer aba, so como valor
// inicial de uma aba nova.
const chave = (userId: string) => `whaviso:loja-ativa:${userId}`

export function lerLojaSalva(userId: string): string | null {
  try {
    const daAba = sessionStorage.getItem(chave(userId))
    if (daAba) return daAba
  } catch {
    // sessionStorage indisponivel: cai para o padrao global.
  }
  try {
    return localStorage.getItem(chave(userId))
  } catch {
    return null
  }
}

export function salvarLoja(userId: string, lojaId: string): void {
  try {
    sessionStorage.setItem(chave(userId), lojaId)
  } catch {
    // indisponivel (modo privado, quota): ignora.
  }
  try {
    localStorage.setItem(chave(userId), lojaId)
  } catch {
    // idem.
  }
}
