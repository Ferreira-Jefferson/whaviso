import { extendTailwindMerge } from 'tailwind-merge'

// Nomes próprios do index.css. Sem isto, o merge lê `text-miudo` como cor e apaga a cor do texto.
const twMerge = extendTailwindMerge({
  extend: { theme: { radius: ['card', 'input', 'pill'], text: ['mini', 'miudo'], shadow: ['cartao', 'elevado', 'marcador', 'flutuante', 'janela'] } },
})

/**
 * Junta classes condicionais e resolve conflitos do Tailwind (o ultimo utilitario do
 * mesmo grupo vence). Sem isso, um `className` que sobrescreve um utilitario base do
 * componente (ex.: `max-w-2xl` sobre um `max-w-sm`) nao tinha efeito e a tela quebrava.
 */
export function cn(...classes: Array<string | false | null | undefined>): string {
  return twMerge(classes.filter(Boolean).join(' '))
}
