// Landing publica: apresenta o produto e leva ao login. Sem dado de servidor.
import { useEffect } from 'react'
import { Link } from 'react-router'
import { BellLogo, ID_CONTEUDO, PularConteudo, RodapeSite, LinkBotao, Card } from '@/shared/ui'
import { Comparador } from '../components/Comparador'
import { Planos } from '../components/Planos'

const BENEFICIOS = [
  {
    titulo: 'Pedidos pelo WhatsApp',
    texto: 'O atendimento recebe e organiza os pedidos na conversa, sem planilha e sem anotar à mão.',
  },
  {
    titulo: 'Tudo num só painel',
    texto: 'Acompanhe o que chegou, o que está em preparo e o que já saiu, em tempo real.',
  },
  {
    titulo: 'Gestão do restaurante',
    texto: 'Cardápio, caixa, entregas e estoque no mesmo lugar, junto com os pedidos.',
  },
]

export default function Landing() {
  useEffect(() => {
    document.title = 'Whaviso | Pedidos de restaurante por WhatsApp'
  }, [])

  return (
    <div className="flex min-h-dvh flex-col">
      <PularConteudo />
      <header className="mx-auto flex w-full max-w-7xl items-center justify-between px-4 py-4">
        <Link to="/" className="inline-flex items-center gap-2 text-salvia pointer-coarse:min-h-11">
          <BellLogo className="size-9 text-dourado" />
          <span className="font-display text-xl font-semibold">whaviso</span>
        </Link>
        <nav className="flex items-center gap-1 sm:gap-2">
          <a
            href="#comparar"
            className="hidden rounded-input px-3 py-2 text-sm font-medium text-tinta-2 hover:text-tinta sm:block pointer-coarse:min-h-11 pointer-coarse:content-center"
          >
            Comparar custos
          </a>
          <a
            href="#planos"
            className="hidden rounded-input px-3 py-2 text-sm font-medium text-tinta-2 hover:text-tinta sm:block pointer-coarse:min-h-11 pointer-coarse:content-center"
          >
            Planos
          </a>
          <LinkBotao para="/entrar">Entrar</LinkBotao>
        </nav>
      </header>

      <main id={ID_CONTEUDO} tabIndex={-1} className="flex-1 focus:outline-none">
        <section className="mx-auto flex w-full max-w-3xl flex-col items-center gap-6 px-4 py-16 text-center md:py-24">
          <BellLogo className="size-20 text-dourado" />
          <h1 className="font-display text-4xl text-salvia md:text-5xl">
            Pedidos do seu restaurante, direto pelo WhatsApp
          </h1>
          <p className="max-w-xl text-lg text-tinta-2">
            O Whaviso automatiza o atendimento dos pedidos e reúne tudo num painel simples, para você
            vender mais e perder menos tempo.
          </p>
          <LinkBotao para="/entrar" className="px-8 py-3 text-base font-semibold">
            Entrar
          </LinkBotao>
        </section>

        <section className="mx-auto grid w-full max-w-7xl gap-4 px-4 pb-16 md:grid-cols-3">
          {BENEFICIOS.map((b) => (
            <Card key={b.titulo} className="p-6">
              <h2 className="font-display text-xl text-salvia">{b.titulo}</h2>
              <p className="mt-2 text-sm text-tinta-2">{b.texto}</p>
            </Card>
          ))}
        </section>

        <Comparador />

        <Planos />
      </main>

      <RodapeSite />
    </div>
  )
}
