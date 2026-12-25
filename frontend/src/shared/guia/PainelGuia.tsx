// Painel do Guia: pergunta, modo Explorar e passo a passo sobre a tela real.
// O Guia nunca aperta um botão pela pessoa: ele mostra onde fica.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { ArrowRight, FileDown, MousePointerClick, X } from 'lucide-react'
import { BotaoIcone, Button, CampoBusca, CartaoClicavel, LinkTexto, PainelFlutuante } from '@/shared/ui'
import { janelaDoTopo } from '@/shared/ui/janela_topo'
import { useAlvo, useDestaque, useExplorar, usePresentes } from './alvos'
import { ID_BOTAO_GUIA } from './BotaoGuia'
import { buscar } from './busca'
import { CONTEUDO, conteudoDaTela, tarefaPorId, TAREFAS } from './catalogo'
import { useGuia, type VistaGuia } from './context'
import type { ConteudoTela, TarefaGuia, TelaMenu } from './tipos'

const MANUAL = '/manual-whaviso.pdf'
/** Tempo para a tela carregar antes de dizer que a parte não está nela. */
const ESPERA_ALVO_MS = 1500

interface Props {
  vista: VistaGuia
  telas: readonly TelaMenu[]
  pode: (permissao: string) => boolean
}

export default function PainelGuia({ vista, telas, pode }: Props) {
  const { mudar } = useGuia()
  const { pathname } = useLocation()
  const navegar = useNavigate()
  const caminho = pathname.split('/')[1] ?? ''
  const conteudo = conteudoDaTela(caminho)
  const [pergunta, setPergunta] = useState('')

  const tarefa = vista.tipo === 'tarefa' ? tarefaPorId(vista.tarefa) : undefined
  const alvoId = vista.tipo === 'explorar' ? vista.parte : tarefa && vista.tipo === 'tarefa' ? (tarefa.passos[vista.passo]?.alvo ?? null) : null
  const alvo = useAlvo(alvoId)
  useDestaque(alvo)

  const painel = useRef<HTMLElement>(null)
  const lado = useLadoLivre(alvo, painel)

  const desligar = useCallback(() => {
    mudar(null)
    document.getElementById(ID_BOTAO_GUIA)?.focus()
  }, [mudar])

  // Esc desliga o Guia. Com uma janela aberta, o Esc é da janela.
  useEffect(() => {
    const teclou = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented && !janelaDoTopo()) desligar()
    }
    document.addEventListener('keydown', teclou)
    return () => document.removeEventListener('keydown', teclou)
  }, [desligar])

  const titulo = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    titulo.current?.focus({ preventScroll: true })
  }, [vista.tipo])

  const comecar = (t: TarefaGuia) => {
    if (caminho !== t.tela) void navegar(`/${t.tela}`)
    mudar({ tipo: 'tarefa', tarefa: t.id, passo: 0 })
  }

  return (
    <PainelFlutuante rotulo="Guia" lado={lado} ref={painel}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 ref={titulo} tabIndex={-1} className="font-display text-lg font-semibold text-salvia focus:outline-none">
          {vista.tipo === 'inicio' ? 'Guia' : vista.tipo === 'explorar' ? `Explorar${conteudo ? `: ${conteudo.nome}` : ''}` : tarefa?.titulo}
        </h2>
        <BotaoIcone rotulo="Desligar o Guia" onClick={desligar} className="-mr-2 -mt-1">
          <X className="size-5" strokeWidth={1.75} aria-hidden />
        </BotaoIcone>
      </div>
      {vista.tipo === 'inicio' && (
        <Inicio
          pergunta={pergunta}
          aoPerguntar={setPergunta}
          conteudo={conteudo}
          tarefas={TAREFAS.filter((t) => pode(t.permissao) && telas.some((x) => x.caminho === t.tela))}
          telas={telas}
          aoExplorar={() => mudar({ tipo: 'explorar', parte: null })}
          aoComecar={comecar}
          aoAbrirTela={(t) => {
            void navegar(`/${t.caminho}`)
            if (conteudoDaTela(t.caminho)) mudar({ tipo: 'explorar', parte: null })
          }}
        />
      )}
      {vista.tipo === 'explorar' && (
        <Explorar
          key={caminho}
          conteudo={conteudo}
          parte={vista.parte}
          telas={telas.filter((t) => CONTEUDO.some((c) => c.tela === t.caminho))}
          aoEscolher={(parte) => mudar({ tipo: 'explorar', parte })}
          aoAbrirTela={(t) => {
            void navegar(`/${t.caminho}`)
            mudar({ tipo: 'explorar', parte: null })
          }}
        />
      )}
      {vista.tipo === 'tarefa' && tarefa && (
        <Tarefa
          key={`${tarefa.id}-${vista.passo}`}
          tarefa={tarefa}
          passo={vista.passo}
          alvo={alvo}
          foraDaTela={caminho !== tarefa.tela}
          irPara={(passo) => mudar({ tipo: 'tarefa', tarefa: tarefa.id, passo })}
          voltarATela={() => comecar(tarefa)}
        />
      )}
      {vista.tipo !== 'inicio' && (
        <p className="mt-3 border-t border-linha pt-3">
          <LinkTexto onClick={() => mudar({ tipo: 'inicio' })}>Fazer outra pergunta</LinkTexto>
        </p>
      )}
    </PainelFlutuante>
  )
}

/** O painel sobe quando taparia a parte destacada, se em cima houver espaço livre. */
function useLadoLivre(alvo: HTMLElement | null, painel: React.RefObject<HTMLElement | null>): 'baixo' | 'cima' {
  const [lado, setLado] = useState<'baixo' | 'cima'>('baixo')
  useLayoutEffect(() => {
    const medir = () => {
      const p = painel.current?.getBoundingClientRect()
      if (!alvo || !p) return setLado('baixo')
      const a = alvo.getBoundingClientRect()
      const naColuna = a.right > p.left && a.left < p.right
      const tapa = (topo: number) => naColuna && a.bottom > topo && a.top < topo + p.height
      setLado(tapa(window.innerHeight - p.height - 76) && !tapa(68) ? 'cima' : 'baixo')
    }
    medir()
    window.addEventListener('scroll', medir, true)
    window.addEventListener('resize', medir)
    return () => {
      window.removeEventListener('scroll', medir, true)
      window.removeEventListener('resize', medir)
    }
  }, [alvo, painel])
  return lado
}

interface InicioProps {
  pergunta: string
  aoPerguntar: (texto: string) => void
  conteudo: ConteudoTela | undefined
  tarefas: readonly TarefaGuia[]
  telas: readonly TelaMenu[]
  aoExplorar: () => void
  aoComecar: (t: TarefaGuia) => void
  aoAbrirTela: (t: TelaMenu) => void
}

function Inicio({ pergunta, aoPerguntar, conteudo, tarefas, telas, aoExplorar, aoComecar, aoAbrirTela }: InicioProps) {
  const achados = useMemo(() => buscar(pergunta, tarefas, telas), [pergunta, tarefas, telas])
  const perguntou = pergunta.trim().length > 1
  const daTela = tarefas.filter((t) => t.tela === conteudo?.tela)
  const lista = perguntou ? achados.tarefas : daTela.length > 0 ? daTela : tarefas
  const nada = perguntou && lista.length === 0 && achados.telas.length === 0
  return (
    <div className="grid gap-3">
      <CampoBusca rotulo="O que você quer fazer?" placeholder="Ex.: como fecho o caixa?" valor={pergunta} aoMudar={aoPerguntar} />
      <p className="sr-only" aria-live="polite">
        {perguntou && (nada ? 'Nada encontrado.' : `${lista.length + achados.telas.length} resultados.`)}
      </p>
      {nada && <p className="text-tinta-2">Não achei esse assunto. Use outras palavras ou abra o manual.</p>}
      {lista.length > 0 && (
        <section className="grid gap-1.5">
          <h3 className="font-sans text-xs font-bold text-tinta-2">Passo a passo</h3>
          {lista.map((t) => (
            <CartaoClicavel key={t.id} denso onClick={() => aoComecar(t)}>
              <span className="min-w-0 flex-1">{t.titulo}</span>
              <ArrowRight className="size-4 flex-none text-tinta-2" strokeWidth={1.75} aria-hidden />
            </CartaoClicavel>
          ))}
        </section>
      )}
      {achados.telas.length > 0 && (
        <section className="grid gap-1.5">
          <h3 className="font-sans text-xs font-bold text-tinta-2">Telas</h3>
          {achados.telas.map((t) => (
            <CartaoClicavel key={t.caminho} denso onClick={() => aoAbrirTela(t)}>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">Abrir {t.rotulo}</span>
                <span className="block text-tinta-2">{t.descricao}</span>
              </span>
            </CartaoClicavel>
          ))}
        </section>
      )}
      <div className="grid justify-items-start gap-3 border-t border-linha pt-3">
        <Button variante="secondary" className="w-full" onClick={aoExplorar}>
          <MousePointerClick className="size-4" strokeWidth={1.75} aria-hidden />
          Explorar esta tela
        </Button>
        <LinkTexto href={MANUAL} baixar="manual-whaviso.pdf">
          <FileDown className="size-4" strokeWidth={1.75} aria-hidden />
          Baixar o manual (PDF)
        </LinkTexto>
      </div>
    </div>
  )
}

interface ExplorarProps {
  conteudo: ConteudoTela | undefined
  parte: string | null
  telas: readonly TelaMenu[]
  aoEscolher: (id: string | null) => void
  aoAbrirTela: (t: TelaMenu) => void
}

const SEM_PARTES: readonly string[] = []

function Explorar({ conteudo, parte, telas, aoEscolher, aoAbrirTela }: ExplorarProps) {
  const escolher = useRef(aoEscolher)
  useEffect(() => {
    escolher.current = aoEscolher
  })
  const aoTocar = useCallback((id: string | null) => {
    if (id) escolher.current(id)
  }, [])
  useExplorar(conteudo !== undefined, aoTocar)
  const ids = useMemo(() => conteudo?.partes.map((p) => p.id) ?? SEM_PARTES, [conteudo])
  const presentes = usePresentes(ids)

  if (!conteudo) {
    return (
      <div className="grid gap-2">
        <p>O Guia ainda não explica esta tela. Escolha uma destas:</p>
        {telas.map((t) => (
          <CartaoClicavel key={t.caminho} denso onClick={() => aoAbrirTela(t)}>
            {t.rotulo}
          </CartaoClicavel>
        ))}
      </div>
    )
  }
  const aberta = conteudo.partes.find((p) => p.id === parte)
  return (
    <div className="grid gap-3">
      <div aria-live="polite">
        {aberta ? (
          <>
            <p className="font-bold">{aberta.titulo}</p>
            <p className="mt-1">{aberta.oQueE}</p>
            <p className="mt-1 text-tinta-2">{aberta.quandoUsar}</p>
          </>
        ) : (
          <>
            <p>{conteudo.resumo}</p>
            <p className="mt-1 text-tinta-2">Toque em uma parte marcada. O Guia explica a parte. Nada é gravado.</p>
          </>
        )}
      </div>
      {aberta ? (
        <Button variante="secondary" onClick={() => aoEscolher(null)}>
          Ver todas as partes
        </Button>
      ) : (
        <ul className="flex flex-wrap gap-1.5">
          {conteudo.partes
            .filter((p) => presentes.includes(p.id))
            .map((p) => (
              <li key={p.id}>
                <Button variante="secondary" tamanho="sm" onClick={() => aoEscolher(p.id)}>
                  {p.titulo}
                </Button>
              </li>
            ))}
        </ul>
      )}
    </div>
  )
}

interface TarefaProps {
  tarefa: TarefaGuia
  passo: number
  alvo: HTMLElement | null
  foraDaTela: boolean
  irPara: (passo: number) => void
  voltarATela: () => void
}

function Tarefa({ tarefa, passo, alvo, foraDaTela, irPara, voltarATela }: TarefaProps) {
  const total = tarefa.passos.length
  const atual = tarefa.passos[passo]
  const ultimo = passo === total - 1
  const seguinte = useAlvo(atual?.avancaSozinho ? (tarefa.passos[passo + 1]?.alvo ?? null) : null)
  const [esperou, setEsperou] = useState(false)
  const ir = useRef(irPara)
  useEffect(() => {
    ir.current = irPara
  })

  useEffect(() => {
    if (seguinte) ir.current(passo + 1)
  }, [seguinte, passo])

  // O último passo é a ação de verdade: quem toca é a pessoa. O Guia só percebe o toque.
  useEffect(() => {
    if (!ultimo || !atual) return
    const tocou = (e: MouseEvent) => {
      const el = e.target instanceof Element ? e.target.closest(`[data-guia="${atual.alvo}"]`) : null
      if (el) ir.current(passo + 1)
    }
    document.addEventListener('click', tocou, true)
    return () => document.removeEventListener('click', tocou, true)
  }, [ultimo, atual, passo])

  useEffect(() => {
    setEsperou(false)
    if (alvo) return
    const t = window.setTimeout(() => setEsperou(true), ESPERA_ALVO_MS)
    return () => window.clearTimeout(t)
  }, [alvo])

  if (foraDaTela) {
    return (
      <div className="grid gap-3">
        <p>Você saiu da tela deste passo a passo.</p>
        <Button onClick={voltarATela}>Voltar ao passo a passo</Button>
      </div>
    )
  }
  if (!atual) {
    return (
      <div className="grid gap-3" aria-live="polite">
        <p className="font-bold">Fim do passo a passo</p>
        <p>Confira o resultado na tela. Se aparecer um erro, corrija e toque de novo.</p>
      </div>
    )
  }
  const faltando = !alvo && esperou
  const podeVoltar = passo > 0 && !tarefa.passos[passo - 1]?.avancaSozinho
  return (
    <div className="grid gap-3">
      <div aria-live="polite">
        <p className="text-tinta-2">
          Passo {passo + 1} de {total}
        </p>
        <p className="mt-1 text-base">
          {faltando ? (atual.seFaltar ?? 'Esta parte não está na tela agora. Recomece o passo a passo.') : atual.texto}
        </p>
      </div>
      {faltando ? (
        passo > 0 && (
          <Button variante="secondary" onClick={() => irPara(0)}>
            Recomeçar
          </Button>
        )
      ) : (
        <div className="flex flex-wrap gap-2 empty:hidden">
          {podeVoltar && (
            <Button variante="secondary" onClick={() => irPara(passo - 1)}>
              Voltar
            </Button>
          )}
          {!ultimo && !atual.avancaSozinho && <Button onClick={() => irPara(passo + 1)}>Próximo</Button>}
        </div>
      )}
    </div>
  )
}
