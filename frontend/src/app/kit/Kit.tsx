// Catálogo vivo da biblioteca (/_kit). Só existe em desenvolvimento: ver app/arvore.tsx.
// Peça nova em shared/ui entra aqui com as variantes e os estados.
import { useState, type ReactNode } from 'react'
import { ArrowLeft, Check, Clock, Inbox, Trash2, Wallet } from 'lucide-react'
import css from '@/index.css?raw'
import {
  AlertaClienteSuspeito, AreaErroConsole, Avatar, Badge, Banner, BellLogo, Button, CaixaMarcar, Card,
  ChavePixInput, ConfirmDialog, Contador, CopyLinkButton, DateInput, DicaTipoChave, Dialog, BotaoFecharDialog,
  EmptyState, ErrorState, Field, FormaEntregaDialog, GraficoBarras, GraficoColunas, IconChip, InfoHint, Input, MeterBar,
  MoneyInput, MoneyText, OpcaoComPreco, Pagina, PainelFlutuante, PhoneInput, Placeholder, RodapeSite, SecretField, SectionHeader,
  SegmentedControl, Select, SeletorPeriodo, SeloSuspeito, Skeleton, Spinner, StatCard, Switch, TableResponsive,
  Tabs, TelefoneRevelavel, Textarea, useToast,
  BlocoPainel, BolhaMensagem, BotaoIcone, CampoBusca, CampoMensagem, CarregarMais, CartaoClicavel,
  ChipAlternar, Dado, ItemLista, LinkBotao, LinkTexto, Recolhivel, SecaoJanela, SeletorBusca,
} from '@/shared/ui'
import { ModeloFormulario } from './modelos/ModeloFormulario'
import { ModeloLista } from './modelos/ModeloLista'
import { ModeloPainel } from './modelos/ModeloPainel'
import { ModeloQuadro } from './modelos/ModeloQuadro'

// Lidos do index.css: o catálogo acompanha os tokens sem lista própria.
const CORES = [...css.matchAll(/^\s*--color-([\w-]+):\s*(#[0-9a-fA-F]+|var\([^)]+\))/gm)].map((m) => m[1] ?? '')

const OPCOES = [
  { value: 'um', label: 'Abertos' },
  { value: 'dois', label: 'Prontos' },
  { value: 'tres', label: 'Entregues' },
]

function Secao({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <SectionHeader titulo={titulo} />
      {children}
    </section>
  )
}

function Peca({ nome, children }: { nome: string; children: ReactNode }) {
  return (
    <Card className="flex min-w-0 flex-col gap-3">
      <h3 className="text-base">{nome}</h3>
      <div className="flex min-w-0 flex-wrap items-center gap-3">{children}</div>
    </Card>
  )
}

export default function Kit() {
  const { mostrarToast } = useToast()
  const [ligado, setLigado] = useState(true)
  const [marcado, setMarcado] = useState(true)
  const [valor, setValor] = useState<number | null>(1250)
  const [fone, setFone] = useState<string | null>(null)
  const [data, setData] = useState('2026-01-15')
  const [escolha, setEscolha] = useState('um')
  const [aba, setAba] = useState('a')
  const [dias, setDias] = useState(7)
  const [chave, setChave] = useState('')
  const [tipo, setTipo] = useState<Parameters<typeof ChavePixInput>[0]['escolha']>('')
  const [janela, setJanela] = useState<'dialogo' | 'confirma' | 'entrega' | null>(null)
  const [painel, setPainel] = useState(false)
  const fechar = () => setJanela(null)
  const [busca, setBusca] = useState('')
  const [termo, setTermo] = useState('')
  const [conta, setConta] = useState<{ nome: string } | null>(null)

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-6">
      <Pagina titulo="Kit de interface" descricao="Cada peça de shared/ui, com variantes e estados. Regras em frontend/GUIA-UI.md." className="flex flex-col gap-8">
        <Secao titulo="Cores">
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {CORES.map((nome) => (
              <li key={nome} className="rounded-input border border-linha bg-cartao p-2 text-xs">
                <span className="mb-1 block h-10 rounded-input border border-linha" style={{ background: `var(--color-${nome})` }} />
                {nome}
              </li>
            ))}
          </ul>
        </Secao>

        <Secao titulo="Letra, raio e sombra">
          <Card className="flex flex-col gap-2">
            <p className="font-display text-2xl">Título em Lora</p>
            <p>Texto do corpo em Karla.</p>
            <p className="text-sm text-tinta-2">Apoio (text-sm)</p>
            <p className="text-miudo">Miúdo (text-miudo)</p>
            <p className="text-mini">Selo (text-mini)</p>
            <div className="flex flex-wrap gap-4 py-2 text-xs">
              <span className="rounded-card border border-linha bg-cartao p-4 shadow-cartao">cartao</span>
              <span className="rounded-input border border-linha bg-cartao p-4 shadow-elevado">elevado</span>
              <span className="rounded-pill border border-linha bg-cartao p-4 shadow-flutuante">flutuante</span>
              <span className="rounded-card border border-linha bg-cartao p-4 shadow-janela">janela</span>
            </div>
          </Card>
        </Secao>

        <Secao titulo="Ações">
          <Peca nome="Button">
            <Button>Primário</Button>
            <Button variante="secondary">Secundário</Button>
            <Button variante="ghost">Discreto</Button>
            <Button variante="destructive">Apagar</Button>
            <Button loading>Salvando</Button>
            <Button disabled>Desabilitado</Button>
            <Button tamanho="sm">Pequeno</Button>
            <Button tamanho="fino">Fino</Button>
            <Button tamanho="fino" variante="contorno">+ Adicionais</Button>
            <Button tamanho="fino" variante="repetir">Igual à anterior</Button>
            <Button tamanho="icone" variante="secondary" aria-label="Confirmar">
              <Check aria-hidden className="size-4" />
            </Button>
          </Peca>
          <Peca nome="BotaoIcone">
            {(['neutro', 'borda', 'cheio', 'perigo'] as const).map((v) => (
              <BotaoIcone key={v} variante={v} rotulo={v}>
                {v === 'perigo' ? <Trash2 aria-hidden className="size-5" /> : <ArrowLeft aria-hidden className="size-5" />}
              </BotaoIcone>
            ))}
            <BotaoIcone variante="perigoBorda" fino rotulo="Remover item">
              <Trash2 aria-hidden className="size-4" />
            </BotaoIcone>
            <BotaoIcone variante="borda" rotulo="Salvando" carregando>
              <Check aria-hidden className="size-5" />
            </BotaoIcone>
          </Peca>
          <Peca nome="LinkBotao e LinkTexto">
            <LinkBotao para="/_kit" variante="secondary">Ir para a rota</LinkBotao>
            <LinkTexto para="/_kit">Texto de marca</LinkTexto>
            <LinkTexto tom="perigo" onClick={() => undefined}>Remover</LinkTexto>
            <LinkTexto onClick={() => undefined} disabled>Desabilitado</LinkTexto>
          </Peca>
          <Peca nome="ChipAlternar">
            <ChipAlternar marcado={marcado} aoMudar={setMarcado} rotulo="Segunda-feira">Seg</ChipAlternar>
            <ChipAlternar marcado={false} aoMudar={() => undefined} disabled>Ter</ChipAlternar>
            <ChipAlternar fino marcado={marcado} aoMudar={setMarcado}>Farofa</ChipAlternar>
            <ChipAlternar fino marcado alerta aoMudar={() => undefined}>Uma a mais</ChipAlternar>
          </Peca>
          <Peca nome="CarregarMais">
            <CarregarMais temMais carregando={false} aoCarregar={() => undefined} />
            <CarregarMais temMais carregando aoCarregar={() => undefined} tamanho="sm" />
          </Peca>
          <Peca nome="CopyLinkButton">
            <CopyLinkButton link="https://exemplo.com.br/loja" rotulo="Link da loja" className="w-full" />
          </Peca>
          <Peca nome="Switch">
            <Switch ligado={ligado} onMudar={setLigado} rotulo="Item ativo" />
            <Switch ligado={false} onMudar={() => undefined} rotulo="Desabilitado" disabled />
            <Switch ligado carregando onMudar={() => undefined} rotulo="Salvando" />
          </Peca>
        </Secao>

        <Secao titulo="Campos">
          <Peca nome="Field, Input, Textarea e InfoHint">
            <div className="grid w-full gap-3 sm:grid-cols-2">
              <Field label="Nome" dica="Como aparece para o cliente."><Input placeholder="Nome do item" /></Field>
              <Field label="Com erro" erro="Preencha este campo."><Input /></Field>
              <Field label="Observação"><Textarea rows={2} /></Field>
              <Field label="Desabilitado"><Input disabled value="Fixo" readOnly /></Field>
            </div>
            <InfoHint texto="Explicação curta." />
          </Peca>
          <Peca nome="MoneyInput, PhoneInput e DateInput">
            <div className="grid w-full gap-3 sm:grid-cols-3">
              <Field label="Preço"><MoneyInput value={valor} onChange={setValor} /></Field>
              <Field label="Telefone"><PhoneInput value={fone} onChange={setFone} /></Field>
              <Field label="Data"><DateInput value={data} onChange={(e) => setData(e.target.value)} /></Field>
            </div>
          </Peca>
          <Peca nome="Select, SegmentedControl, SeletorPeriodo e CaixaMarcar">
            <Select ariaLabel="Situação" value={escolha} onChange={setEscolha} options={OPCOES} />
            <SegmentedControl ariaLabel="Situação" value={escolha} onChange={setEscolha} options={OPCOES} />
            <SeletorPeriodo dias={dias} onChange={setDias} opcoes={[{ dias: 7, rotulo: '7 dias' }, { dias: 30, rotulo: '30 dias' }]} />
            <CaixaMarcar rotulo="Linha" dica="Com dica." checked={marcado} onChange={(e) => setMarcado(e.target.checked)} />
            <CaixaMarcar variante="cartao" rotulo="Cartão" checked={marcado} onChange={(e) => setMarcado(e.target.checked)} />
          </Peca>
          <Peca nome="OpcaoComPreco">
            <div className="w-full max-w-xs">
              <OpcaoComPreco tipo="checkbox" nome="Bacon" precoCentavos={400} checked={marcado} onChange={(e) => setMarcado(e.target.checked)} />
              <OpcaoComPreco tipo="radio" name="kit-ponto" nome="Ao ponto" precoCentavos={0} defaultChecked />
            </div>
          </Peca>
          <Peca nome="ChavePixInput, DicaTipoChave e SecretField">
            <div className="w-full">
              <ChavePixInput chave={chave} onChaveChange={setChave} escolha={tipo} onEscolhaChange={setTipo} />
            </div>
            <DicaTipoChave chave="nome@exemplo.com" />
            <SecretField ultimos4="1234" />
          </Peca>
        </Secao>

        <Secao titulo="Busca e conversa">
          <Peca nome="CampoBusca e SeletorBusca">
            <CampoBusca rotulo="Buscar clientes" placeholder="Buscar por nome" valor={busca} aoMudar={setBusca} className="w-full" />
            <SeletorBusca
              className="w-full"
              rotulo="Buscar conta"
              placeholder="Digite 2 letras"
              escolhido={conta}
              itens={termo.length >= 2 ? [{ id: '1', nome: 'Loja Centro', extra: <Badge tom="sucesso">ativa</Badge> }] : []}
              carregando={false}
              textoVazio="Nenhuma conta."
              aoBuscar={setTermo}
              aoEscolher={() => setConta({ nome: 'Loja Centro' })}
              aoLimpar={() => setConta(null)}
            />
          </Peca>
          <Peca nome="ItemLista e CartaoClicavel">
            <div className="w-full">
              <ItemLista selecionado onClick={() => undefined}>Conversa aberta</ItemLista>
              <ItemLista selecionado={false} onClick={() => undefined}>Outra conversa</ItemLista>
            </div>
            <CartaoClicavel selecionado>Escolhido</CartaoClicavel>
            <CartaoClicavel>Loja Centro</CartaoClicavel>
            <CartaoClicavel denso disabled>Denso e desabilitado</CartaoClicavel>
          </Peca>
          <Peca nome="BolhaMensagem e CampoMensagem">
            <div className="flex w-full flex-col gap-2">
              <BolhaMensagem lado="esquerda" autor="Maria" hora="14:01">Meu pedido saiu?</BolhaMensagem>
              <BolhaMensagem lado="direita" autor="Você" hora="14:02">Já saiu.</BolhaMensagem>
              <BolhaMensagem lado="direita" suave hora="14:02">Mensagem da automação.</BolhaMensagem>
              <BolhaMensagem lado="esquerda" italico hora="14:03">Áudio não suportado.</BolhaMensagem>
              <CampoMensagem rotulo="Resposta" maximo={2000} enviando={false} dica="Enter envia." aoEnviar={() => undefined} />
            </div>
          </Peca>
        </Secao>

        <Secao titulo="Blocos">
          <div className="grid gap-3 sm:grid-cols-3">
            <BlocoPainel titulo="Vendas" descricao="Com conteúdo.">Conteúdo.</BlocoPainel>
            <BlocoPainel titulo="Carregando" carregando />
            <BlocoPainel titulo="Com erro" erro aoTentarDeNovo={() => undefined} />
          </div>
          <Peca nome="Dado, SecaoJanela e Recolhivel">
            <div className="w-full">
              <SecaoJanela titulo="Pagamento">
                <dl className="grid gap-2 text-sm">
                  <Dado rotulo="Total">R$ 10,00</Dado>
                  <Dado rotulo="Forma" arranjo="coluna">Pix</Dado>
                </dl>
              </SecaoJanela>
              <Recolhivel titulo="Cancelados (2)">Dois itens.</Recolhivel>
              <Recolhivel titulo="Mais opções" tom="marca">Outras opções.</Recolhivel>
            </div>
          </Peca>
        </Secao>

        <Secao titulo="Dados">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard rotulo="Vendas" centavos={125000} detalhe="32 pedidos" icone={<Wallet aria-hidden className="size-4" />} iconeEmChip tom="folha" destaque />
            <StatCard rotulo="Carregando" centavos={0} carregando />
            <StatCard rotulo="Sem permissão" valor={null} />
            <StatCard rotulo="Lucro" valor="sem custo cadastrado" valorTexto />
          </div>
          <Peca nome="Contador e MoneyText">
            <dl className="flex gap-6">
              <Contador valor={12} rotulo="abertas" />
              <Contador valor={2} rotulo="atrasadas" alerta />
              <Contador valor={5} rotulo="em rota" denso />
              <Contador valor={3} rotulo="prazo" icone={<Clock aria-hidden className="size-4" />} />
            </dl>
            <MoneyText centavos={4590} />
          </Peca>
          <Peca nome="Badge, selos, Avatar e IconChip">
            {(['neutro', 'marca', 'sucesso', 'atencao', 'erro', 'revisao'] as const).map((t) => (
              <Badge key={t} tom={t}>{t}</Badge>
            ))}
            <SeloSuspeito />
            <Avatar nome="Maria" />
            <Avatar nome="João" forma="quadrado" tom="neutro" tamanho="lg" />
            {(['salvia', 'folha', 'ambar', 'barro', 'dourado', 'revisao', 'neutro'] as const).map((t) => (
              <IconChip key={t} tom={t}><Check aria-hidden className="size-4" /></IconChip>
            ))}
          </Peca>
          <Peca nome="MeterBar, GraficoBarras e GraficoColunas">
            <div className="flex w-full flex-col gap-3">
              <MeterBar valor={65} rotulo="Uso" />
              <GraficoBarras dados={[{ rotulo: 'Balcão', valor: 4 }, { rotulo: 'Entrega', valor: 9 }]} />
              <GraficoBarras dados={[]} />
              <GraficoColunas
                resumo="Pedidos por hora"
                topo="maximo"
                dados={[2, 5, 9, 4].map((valor, i) => ({ chave: String(i), rotulo: `${11 + i}h`, valor, dica: `${11 + i}h: ${valor} pedidos` }))}
              />
            </div>
          </Peca>
          <TableResponsive
            legenda="Exemplo"
            chaveLinha={(l) => l.nome}
            linhas={[{ nome: 'Maria', pedidos: 3, total: 9000 }, { nome: 'João', pedidos: 1, total: 2500 }]}
            colunas={[
              { chave: 'nome', titulo: 'Nome', principal: true, render: (l) => l.nome },
              { chave: 'pedidos', titulo: 'Pedidos', render: (l) => l.pedidos },
              { chave: 'total', titulo: 'Total', alinhar: 'direita', render: (l) => <MoneyText centavos={l.total} /> },
            ]}
          />
          <Peca nome="TelefoneRevelavel">
            <TelefoneRevelavel mascarado="•••• 0000" aoRevelar={() => Promise.resolve('(00) 00000-0000')} />
          </Peca>
        </Secao>

        <Secao titulo="Estados e avisos">
          <Banner>Informação.</Banner>
          <Banner tom="sucesso">Salvo.</Banner>
          <Banner tom="atencao">Atenção antes de continuar.</Banner>
          <Banner tom="erro">Não foi possível salvar.</Banner>
          <AlertaClienteSuspeito motivo="Exemplo de motivo." />
          <Skeleton className="h-16 w-full" />
          <EmptyState titulo="Nada por aqui" descricao="Diga o próximo passo." icone={<Inbox aria-hidden className="size-8" />} acao={<Button>Criar</Button>} />
          <EmptyState compacto titulo="Nenhum movimento" descricao="Dentro de um cartão." />
          <ErrorState aoTentarDeNovo={() => undefined} />
          <ErrorState compacto titulo="Itens não carregaram" aoTentarDeNovo={() => undefined} />
          <AreaErroConsole erro={null} aoTentarDeNovo={() => undefined} />
          <Peca nome="Spinner e Toast">
            <Spinner />
            <Button variante="secondary" onClick={() => mostrarToast('Item salvo.', { tom: 'sucesso' })}>Aviso</Button>
            <Button variante="secondary" onClick={() => mostrarToast('Item movido.', { acao: { rotulo: 'Desfazer', aoClicar: () => undefined } })}>Aviso com Desfazer</Button>
          </Peca>
        </Secao>

        <Secao titulo="Janelas e navegação">
          <Peca nome="Dialog, ConfirmDialog, FormaEntregaDialog e CamadaFlutuante">
            <Button onClick={() => setJanela('dialogo')}>Janela</Button>
            <Button variante="secondary" onClick={() => setJanela('confirma')}>Confirmação</Button>
            <Button variante="secondary" onClick={() => setJanela('entrega')}>Forma de pagamento</Button>
          </Peca>
          <Dialog aberto={janela === 'dialogo'} onFechar={fechar} titulo="Janela" botaoFechar acoes={<BotaoFecharDialog />}>
            <div className="flex flex-col gap-4">
              <Field label="Data" dica="O calendário e esta dica abrem por cima da janela, sem corte.">
                <DateInput value={data} onChange={(e) => setData(e.target.value)} />
              </Field>
              <Field label="Situação">
                <Select value={escolha} onChange={setEscolha} options={OPCOES} />
              </Field>
            </div>
          </Dialog>
          <ConfirmDialog aberto={janela === 'confirma'} titulo="Apagar o item?" variante="destructive" textoConfirmar="Apagar" onConfirmar={fechar} onCancelar={fechar}>
            Esta ação não volta.
          </ConfirmDialog>
          <FormaEntregaDialog aberto={janela === 'entrega'} codigo="A12" formaInformada={null} onEscolher={fechar} onCancelar={fechar} />
          <Tabs ariaLabel="Exemplo" ativa={aba} aoMudar={setAba} itens={[{ id: 'a', rotulo: 'Primeira', conteudo: <p className="py-3">Um.</p> }, { id: 'b', rotulo: 'Segunda', conteudo: <p className="py-3">Dois.</p> }]} />
          <Peca nome="PainelFlutuante">
            <Button variante="secondary" onClick={() => setPainel((v) => !v)}>Abrir ou fechar o painel</Button>
            {painel && <PainelFlutuante rotulo="Exemplo de painel">Fica no canto e segue usável com uma janela aberta.</PainelFlutuante>}
          </Peca>
          <Peca nome="BellLogo e Placeholder">
            <BellLogo className="size-8 text-dourado" />
            <div className="w-full"><Placeholder titulo="Placeholder" /></div>
          </Peca>
          <RodapeSite />
        </Secao>

        <Secao titulo="Modelos de tela">
          <ModeloLista />
          <ModeloPainel />
          <ModeloQuadro />
          <ModeloFormulario />
        </Secao>
      </Pagina>
    </main>
  )
}
