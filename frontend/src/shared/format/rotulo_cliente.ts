// Rótulo único do cliente nas telas. Nome vazio vira "Cliente sem nome". Quando a api manda
// os 4 últimos dígitos do telefone, o rótulo ganha "· final 1234" para distinguir contatos sem nome.
export const ROTULO_SEM_NOME = 'Cliente sem nome'

export function rotuloCliente(nome: string | null | undefined, finalTelefone?: string | null): string {
  const limpo = nome?.trim()
  if (limpo) return limpo
  const final = finalTelefone?.replace(/\D/g, '').slice(-4)
  return final ? `${ROTULO_SEM_NOME} · final ${final}` : ROTULO_SEM_NOME
}
