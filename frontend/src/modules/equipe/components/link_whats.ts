// Link wa.me com o texto do convite. Sem número: o dono escolhe o contato no WhatsApp.
export function linkWhatsConvite(link: string): string {
  const texto = `Você foi convidado para a equipe no Whaviso. Entre com o seu e-mail Google por este link: ${link}`
  return `https://wa.me/?text=${encodeURIComponent(texto)}`
}
