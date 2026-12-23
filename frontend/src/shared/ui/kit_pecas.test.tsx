// Peças comuns: nome acessível, teclado, estados e o que cada uma entrega ao chamador.
import { useState } from 'react'
import { MemoryRouter } from 'react-router'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import {
  BlocoPainel,
  BolhaMensagem,
  BotaoIcone,
  Button,
  CampoBusca,
  CampoMensagem,
  CarregarMais,
  CartaoClicavel,
  ChipAlternar,
  Dado,
  ItemLista,
  LinkBotao,
  LinkTexto,
  Recolhivel,
  SecaoJanela,
  SeletorBusca,
} from './index'

describe('BotaoIcone', () => {
  it('usa o rótulo como nome, não envia o formulário e trava enquanto carrega', () => {
    const onClick = vi.fn()
    const { rerender } = render(<BotaoIcone rotulo="Voltar" onClick={onClick}>x</BotaoIcone>)
    const botao = screen.getByRole('button', { name: 'Voltar' })
    expect(botao.getAttribute('type')).toBe('button')
    fireEvent.click(botao)
    expect(onClick).toHaveBeenCalledTimes(1)
    rerender(<BotaoIcone rotulo="Voltar" carregando onClick={onClick}>x</BotaoIcone>)
    const depois = screen.getByRole('button', { name: 'Voltar' })
    expect(depois.getAttribute('aria-disabled')).toBe('true')
    fireEvent.click(depois)
    expect(onClick).toHaveBeenCalledTimes(1)
  })
})

describe('Button sm', () => {
  it('fica mais baixo no computador e mantém 44px no toque', () => {
    render(<Button tamanho="sm">Encerrar</Button>)
    const botao = screen.getByRole('button', { name: 'Encerrar' })
    expect(botao.className).toContain('min-h-10')
    expect(botao.className).toContain('pointer-coarse:min-h-11')
    expect(botao.className).not.toContain('min-h-11 items')
  })
})

describe('LinkTexto e LinkBotao', () => {
  it('rota vira link, ação vira botão e aba nova ganha rel', () => {
    const onClick = vi.fn()
    render(
      <MemoryRouter>
        <LinkTexto para="/pessoas">Pessoas</LinkTexto>
        <LinkTexto onClick={onClick} tom="perigo">Remover</LinkTexto>
        <LinkBotao para="/entrar">Entrar</LinkBotao>
        <LinkBotao href="https://example.com" target="_blank" variante="secondary">Abrir</LinkBotao>
      </MemoryRouter>,
    )
    expect(screen.getByRole('link', { name: 'Pessoas' }).getAttribute('href')).toBe('/pessoas')
    fireEvent.click(screen.getByRole('button', { name: 'Remover' }))
    expect(onClick).toHaveBeenCalled()
    expect(screen.getByRole('link', { name: 'Entrar' }).getAttribute('href')).toBe('/entrar')
    expect(screen.getByRole('link', { name: 'Abrir' }).getAttribute('rel')).toBe('noopener noreferrer')
  })
})

describe('CampoBusca', () => {
  it('é uma caixa de busca com nome e entrega o texto', () => {
    const aoMudar = vi.fn()
    render(<CampoBusca rotulo="Buscar clientes" valor="" aoMudar={aoMudar} />)
    fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar clientes' }), { target: { value: 'ana' } })
    expect(aoMudar).toHaveBeenCalledWith('ana')
  })
})

describe('CarregarMais', () => {
  it('some sem próxima página', () => {
    render(<CarregarMais temMais={false} carregando={false} aoCarregar={vi.fn()} />)
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('carregando mantém o foco e não pede de novo', () => {
    const aoCarregar = vi.fn()
    render(<CarregarMais temMais carregando aoCarregar={aoCarregar} rotulo="Ver mais" />)
    const botao = screen.getByRole('button', { name: /Ver mais/ })
    expect(botao).toHaveProperty('disabled', false)
    expect(botao.getAttribute('aria-disabled')).toBe('true')
    fireEvent.click(botao)
    expect(aoCarregar).not.toHaveBeenCalled()
  })
})

describe('Recolhivel', () => {
  it('usa details e summary nativos', () => {
    const { container } = render(<Recolhivel titulo="Cancelados (2)">dois pedidos</Recolhivel>)
    expect(container.querySelector('details > summary')?.textContent).toContain('Cancelados (2)')
    expect(container.querySelector('details[open]')).toBeNull()
  })
})

describe('CampoMensagem', () => {
  function montar(aoEnviar = vi.fn()) {
    render(<CampoMensagem rotulo="Resposta" maximo={10} enviando={false} aoEnviar={aoEnviar} />)
    return { aoEnviar, campo: screen.getByRole('textbox', { name: 'Resposta' }) }
  }

  it('Enter envia o texto aparado e limpa; Shift+Enter não envia', () => {
    const { aoEnviar, campo } = montar()
    expect(screen.getByRole('button', { name: 'Enviar mensagem' })).toHaveProperty('disabled', true)
    fireEvent.change(campo, { target: { value: ' oi ' } })
    fireEvent.keyDown(campo, { key: 'Enter', shiftKey: true })
    expect(aoEnviar).not.toHaveBeenCalled()
    fireEvent.keyDown(campo, { key: 'Enter' })
    expect(aoEnviar).toHaveBeenCalledWith('oi')
    expect(campo).toHaveProperty('value', '')
  })

  it('Enter durante a escrita assistida (IME) não envia', () => {
    const { aoEnviar, campo } = montar()
    fireEvent.change(campo, { target: { value: 'ni' } })
    fireEvent.keyDown(campo, { key: 'Enter', isComposing: true })
    fireEvent.keyDown(campo, { key: 'Enter', keyCode: 229 })
    expect(aoEnviar).not.toHaveBeenCalled()
  })
})

describe('BolhaMensagem', () => {
  it('mostra autor, texto e hora', () => {
    render(<BolhaMensagem lado="esquerda" autor="Loja" hora="10:00">Olá</BolhaMensagem>)
    for (const t of ['Loja', 'Olá', '10:00']) expect(screen.getByText(t)).toBeTruthy()
  })
})

describe('ItemLista, CartaoClicavel e ChipAlternar', () => {
  it('marcam o estado para o leitor de tela', () => {
    const aoMudar = vi.fn()
    render(
      <>
        <ItemLista selecionado>Conversa</ItemLista>
        <CartaoClicavel selecionado={false}>Loja Centro</CartaoClicavel>
        <ChipAlternar marcado={false} aoMudar={aoMudar} rotulo="Segunda-feira">Seg</ChipAlternar>
      </>,
    )
    expect(screen.getByRole('button', { name: 'Conversa' }).getAttribute('aria-current')).toBe('true')
    expect(screen.getByRole('button', { name: 'Loja Centro' }).getAttribute('aria-current')).toBeNull()
    const chip = screen.getByRole('button', { name: 'Segunda-feira' })
    expect(chip.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(chip)
    expect(aoMudar).toHaveBeenCalledWith(true)
  })
})

describe('SeletorBusca', () => {
  it('busca depois da pausa, escolhe e permite trocar', () => {
    vi.useFakeTimers()
    const aoBuscar = vi.fn()
    function Caso() {
      const [escolhido, setEscolhido] = useState<{ nome: string } | null>(null)
      return (
        <SeletorBusca
          rotulo="Buscar conta"
          rotuloLimpar="Trocar conta"
          escolhido={escolhido}
          itens={[{ id: '1', nome: 'Cantina' }]}
          carregando={false}
          textoVazio="Nada."
          aoBuscar={aoBuscar}
          aoEscolher={() => setEscolhido({ nome: 'Cantina' })}
          aoLimpar={() => setEscolhido(null)}
        />
      )
    }
    render(<Caso />)
    fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar conta' }), { target: { value: 'can' } })
    act(() => vi.advanceTimersByTime(300))
    expect(aoBuscar).toHaveBeenLastCalledWith('can')
    fireEvent.click(screen.getByRole('button', { name: 'Cantina' }))
    fireEvent.click(screen.getByRole('button', { name: 'Trocar conta' }))
    expect(screen.getByRole('searchbox', { name: 'Buscar conta' })).toBeTruthy()
    vi.useRealTimers()
  })
})

describe('Dado, SecaoJanela e BlocoPainel', () => {
  it('ligam rótulo ao valor e dão título ao bloco', () => {
    const tentar = vi.fn()
    render(
      <>
        <SecaoJanela titulo="Pagamento">
          <dl>
            <Dado rotulo="Total">R$ 10,00</Dado>
          </dl>
        </SecaoJanela>
        <BlocoPainel titulo="Vendas" erro aoTentarDeNovo={tentar} />
      </>,
    )
    expect(screen.getByRole('term')?.textContent).toContain('Total')
    expect(screen.getByRole('definition')?.textContent).toContain('R$ 10,00')
    expect(screen.getByRole('heading', { name: 'Pagamento' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(tentar).toHaveBeenCalled()
  })
})
