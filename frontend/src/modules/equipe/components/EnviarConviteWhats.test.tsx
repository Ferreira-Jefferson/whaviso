// O convite oferece "Enviar pelo WhatsApp" com o texto e o link do convite (decisão 11 da revisão).
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { EnviarConviteWhats } from './EnviarConviteWhats'
import { linkWhatsConvite } from './link_whats'

const LINK = 'https://app.whaviso.lab/convite/abc123?x=1&y=2'

describe('EnviarConviteWhats', () => {
  afterEach(() => cleanup())

  it('monta o link wa.me com o texto e o link do convite codificados', () => {
    const url = new URL(linkWhatsConvite(LINK))
    expect(url.origin + url.pathname).toBe('https://wa.me/')
    expect(url.searchParams.get('text')).toContain(LINK)
    expect(url.searchParams.get('text')).toContain('convidado')
  })

  it('mostra o botão que abre o WhatsApp em outra aba', () => {
    render(<EnviarConviteWhats link={LINK} />)
    const a = screen.getByRole('link', { name: /Enviar pelo WhatsApp/ }) as HTMLAnchorElement
    expect(a.href.startsWith('https://wa.me/?text=')).toBe(true)
    expect(a.target).toBe('_blank')
    expect(a.rel).toContain('noopener')
  })
})
