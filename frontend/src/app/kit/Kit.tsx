// Catálogo vivo da biblioteca (/_kit). Só existe em desenvolvimento: ver app/arvore.tsx.
// Peça nova em shared/ui entra aqui com as variantes e os estados.
import { useState, type ReactNode } from 'react'
import { Check, Inbox, Wallet } from 'lucide-react'
import css from '@/index.css?raw'
import {
  AlertaClienteSuspeito, AreaErroConsole, Avatar, Badge, Banner, BellLogo, Button, CaixaMarcar, Card,
  ChavePixInput, ConfirmDialog, Contador, CopyLinkButton, DateInput, DicaTipoChave, Dialog, BotaoFecharDialog,
  EmptyState, ErrorState, Field, FormaEntregaDialog, GraficoBarras, IconChip, InfoHint, Input, MeterBar,
  MoneyInput, MoneyText, Pagina, PhoneInput, Placeholder, RodapeSite, SecretField, SectionHeader,
  SegmentedControl, Select, SeletorPeriodo, SeloSuspeito, Skeleton, Spinner, StatCard, Switch, TableResponsive,
  Tabs, TelefoneRevelavel, Textarea, VerTaxas, useToast,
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
  const fechar = () => setJanela(null)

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
            <Button tamanho="icone" variante="secondary" aria-label="Confirmar">
              <Check aria-hidden className="size-4" />
            </Button>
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
          <Peca nome="ChavePixInput, DicaTipoChave e SecretField">
            <div className="w-full">
              <ChavePixInput chave={chave} onChaveChange={setChave} escolha={tipo} onEscolhaChange={setTipo} />
            </div>
            <DicaTipoChave chave="nome@exemplo.com" />
            <SecretField ultimos4="1234" />
          </Peca>
        </Secao>

        <Secao titulo="Dados">
          <div className="grid gap-3 sm:grid-cols-3">
            <StatCard rotulo="Vendas" centavos={125000} detalhe="32 pedidos" icone={<Wallet aria-hidden className="size-4" />} iconeEmChip tom="folha" destaque />
            <StatCard rotulo="Carregando" centavos={0} carregando />
            <StatCard rotulo="Sem permissão" valor={null} />
          </div>
          <Peca nome="Contador e MoneyText">
            <dl className="flex gap-6">
              <Contador valor={12} rotulo="abertas" />
              <Contador valor={2} rotulo="atrasadas" alerta />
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
          <Peca nome="MeterBar e GraficoBarras">
            <div className="flex w-full flex-col gap-3">
              <MeterBar valor={65} rotulo="Uso" />
              <GraficoBarras dados={[{ rotulo: 'Balcão', valor: 4 }, { rotulo: 'Entrega', valor: 9 }]} />
              <GraficoBarras dados={[]} />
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
          <Peca nome="TelefoneRevelavel e VerTaxas">
            <TelefoneRevelavel mascarado="•••• 0000" aoRevelar={() => Promise.resolve('(00) 00000-0000')} />
            <VerTaxas zonas={[{ id: '1', nome: 'Centro', taxa_cliente_centavos: 500, frete_gratis_acima_centavos: 8000, pedido_minimo_centavos: null, ativo: true }]} />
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
          <ErrorState aoTentarDeNovo={() => undefined} />
          <AreaErroConsole erro={null} aoTentarDeNovo={() => undefined} />
          <Peca nome="Spinner e Toast">
            <Spinner />
            <Button variante="secondary" onClick={() => mostrarToast('Item salvo.', { tom: 'sucesso' })}>Aviso</Button>
            <Button variante="secondary" onClick={() => mostrarToast('Item movido.', { acao: { rotulo: 'Desfazer', aoClicar: () => undefined } })}>Aviso com Desfazer</Button>
          </Peca>
        </Secao>

        <Secao titulo="Janelas e navegação">
          <Peca nome="Dialog, ConfirmDialog e FormaEntregaDialog">
            <Button onClick={() => setJanela('dialogo')}>Janela</Button>
            <Button variante="secondary" onClick={() => setJanela('confirma')}>Confirmação</Button>
            <Button variante="secondary" onClick={() => setJanela('entrega')}>Forma de pagamento</Button>
          </Peca>
          <Dialog aberto={janela === 'dialogo'} onFechar={fechar} titulo="Janela" botaoFechar acoes={<BotaoFecharDialog />}>
            Conteúdo da janela.
          </Dialog>
          <ConfirmDialog aberto={janela === 'confirma'} titulo="Apagar o item?" variante="destructive" textoConfirmar="Apagar" onConfirmar={fechar} onCancelar={fechar}>
            Esta ação não volta.
          </ConfirmDialog>
          <FormaEntregaDialog aberto={janela === 'entrega'} codigo="A12" formaInformada={null} onEscolher={fechar} onCancelar={fechar} />
          <Tabs ariaLabel="Exemplo" ativa={aba} aoMudar={setAba} itens={[{ id: 'a', rotulo: 'Primeira', conteudo: <p className="py-3">Um.</p> }, { id: 'b', rotulo: 'Segunda', conteudo: <p className="py-3">Dois.</p> }]} />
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
