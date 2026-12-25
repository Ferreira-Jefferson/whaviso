# Guia de interface do whaviso

Leia este guia inteiro antes de criar ou mudar uma tela, um componente ou um layout.
A biblioteca é `frontend/src/shared/ui`. O catálogo vivo fica em `/_kit` (só em desenvolvimento).

## 1. Regra da biblioteca

Antes de criar qualquer elemento visual, siga os 5 passos:

1. Procure a peça no índice (seção 3) e em `src/shared/ui`.
2. A peça existe: use.
3. Existe parecida: acrescente uma prop ou variante. Mantenha as props antigas. Não copie a peça.
4. Não existe e é elemento genérico: crie em `shared/ui`, com os tokens e o Modern Web Guidance.
5. A composição tem regra de um só módulo (ex.: cartão de pedido): monte no módulo, só com peças e tokens.

Módulo nunca importa módulo. Não instale biblioteca de interface.

Para criar uma peça:

1. Reserve o nome: `(set -C; : > src/shared/ui/<Peca>.tsx)`. O comando falhou? A peça já existe: leia e use.
2. Escreva o cabeçalho `@peca`, `@use`, `@nao`, `@exemplo` logo acima do componente.
3. Exporte a peça em `shared/ui/index.ts`.
4. Teste, rode `npm run kit:indice` e acrescente a peça em `src/app/kit/Kit.tsx`.
5. Commite a peça antes de usar a peça numa tela.

## 2. Tokens

Os tokens ficam no `@theme` de `src/index.css`. Use a classe do token. Não escreva cor em hex, nem `text-[..px]`, `shadow-[..]` ou `rounded-[..]`.

| Para | Classes |
| --- | --- |
| Fundo da página, área elevada ou hover, cartão | `bg-papel`, `bg-papel-2`, `bg-cartao` |
| Divisória decorativa | `border-linha` |
| Borda de campo de formulário | `border-linha-campo` |
| Texto principal, texto de apoio | `text-tinta`, `text-tinta-2` |
| Marca: botão, título, foco, link | `bg-salvia`, `text-salvia`, `bg-salvia-claro` |
| Sucesso, pago: texto | `text-folha-texto` (sobre `bg-folha-claro`) |
| Problema, cancelar, apagar: texto | `text-barro-texto` (sobre `bg-barro-claro`: `text-barro-forte`) |
| Pendente: letra pequena | `text-ambar-texto` sobre `bg-ambar-claro` |
| Pendente: número grande (24 px, ou 18,66 px em negrito) | `text-ambar-numero` |
| Em revisão | `text-revisao`, `bg-revisao-claro` |
| Sino e selo dourado | `text-dourado` (decorativo), `text-dourado-texto` (com sentido) |
| Fundo, botão, barra e ícone decorativo | `folha`, `barro`, `ambar` (sem `-texto`) |

- `salvia` segue a cor da loja ativa (`--cor-primaria`). Não fixe o verde.
- Título: `font-display` (Lora). Texto: Karla, 16 px no corpo. `h1` a `h4` já usam Lora.
- Letra pequena: `text-xs`, `text-miudo` (13 px), `text-mini` (11 px, só selo e contador).
- Raio: `rounded-card`, `rounded-input`, `rounded-pill`.
- Sombra: `shadow-cartao`, `shadow-elevado`, `shadow-flutuante`, `shadow-janela`, `shadow-marcador` (item selecionado).
- Dinheiro: `MoneyText` ou a classe `tabular`. Valores em centavos.
- Junte classes com `cn`. Não monte classe por concatenação de texto.

## 3. Índice da biblioteca

<!-- indice:inicio (gerado por npm run kit:indice, não edite) -->

68 peças. Importe de `@/shared/ui`. O código de cada uma está em `src/shared/ui/`.

- **AlertaClienteSuspeito** (`ClienteSuspeito.tsx`): Alerta de cliente suspeito no pedido ou na conversa, com o motivo. Não: Lista densa: SeloSuspeito. Ex.: `<AlertaClienteSuspeito motivo={motivo} />`
- **AreaErroConsole** (`AreaErroConsole.tsx`): Falha ao carregar uma área do console da plataforma. Não: Telas da loja: ErrorState. Ex.: `<AreaErroConsole erro={lista.error} aoTentarDeNovo={() => void lista.refetch()} />`
- **Avatar** (`Avatar.tsx`): Inicial do nome de uma pessoa, conta ou loja, ao lado do nome escrito. Não: Ícone de área ou de métrica: IconChip. Ex.: `<Avatar nome="Maria" />`
- **Badge** (`Badge.tsx`): Selo curto de status ou contagem, sempre com texto. Não: Cliente suspeito: SeloSuspeito. Ação: Button. Ex.: `<Badge tom="sucesso">Pago</Badge>`
- **Banner** (`Banner.tsx`): Aviso curto que fica na tela: erro de ação, atenção ou sucesso. Não: Aviso que some sozinho: useToast. Falha ao carregar: ErrorState. Ex.: `<Banner tom="erro">Não foi possível salvar.</Banner>`
- **BellLogo** (`BellLogo.tsx`): O sino da marca. Não: Ícone de aviso ou notificação: ícone do lucide-react. Ex.: `<BellLogo className="size-6 text-dourado" />`
- **BlocoPainel** (`BlocoPainel.tsx`): Cartão de painel com título, carregamento e erro próprios, para um bloco falhar sem derrubar a tela. Não: Sem estados de consulta, use Card com SectionHeader. Número único é StatCard. Ex.: `<BlocoPainel titulo="Vendas" carregando={q.isPending} erro={q.isError} aoTentarDeNovo={() => void q.refetch()}>...</BlocoPainel>`
- **BolhaMensagem** (`BolhaMensagem.tsx`): Uma mensagem dentro de uma conversa ou chamado. Não: Aviso do sistema no meio da conversa não é bolha: é uma pílula centrada do próprio módulo. Ex.: `<BolhaMensagem lado="direita" autor="Você" hora="14:02">Já saiu.</BolhaMensagem>`
- **BotaoFecharDialog** (`Dialog.tsx`): Botão Cancelar ou Fechar dentro de um Dialog, com o aviso de descarte. Não: Fora de um Dialog: Button. Ex.: `<BotaoFecharDialog>Cancelar</BotaoFecharDialog>`
- **BotaoIcone** (`BotaoIcone.tsx`): Ação em que só aparece o ícone: voltar, fechar, editar, remover, enviar, mais e menos. Não: Se há texto visível, use Button. Para ligar e desligar, use Switch ou ChipAlternar. Ex.: `<BotaoIcone rotulo="Voltar para a lista" onClick={voltar}><ArrowLeft className="size-5" aria-hidden /></BotaoIcone>`
- **Button** (`Button.tsx`): Ação com texto visível: salvar, criar, confirmar, excluir. Não: Só ícone é BotaoIcone. Navegar é LinkBotao. Texto sublinhado é LinkTexto. Ex.: `<Button variante="secondary" tamanho="sm" loading={salvando}>Salvar</Button>`
- **CaixaMarcar** (`CaixaMarcar.tsx`): Caixa de marcar com rótulo, dica e erro. Não: Ligar algo que vale na hora: Switch. Ex.: `<CaixaMarcar rotulo="Aceito" checked={v} onChange={(e) => setV(e.target.checked)} />`
- **CamadaFlutuante** (`CamadaFlutuante.tsx`): Base de peça que abre por cima da tela presa a um elemento (calendário, dica, lista). Funciona dentro de Dialog. Monte só enquanto está aberta. Não: Data: DateInput. Dica: InfoHint. Janela: Dialog. Aviso: useToast. Ex.: `{aberto && <CamadaFlutuante ancora={botaoRef} aoFechar={() => setAberto(false)}>conteúdo</CamadaFlutuante>}`
- **CampoBusca** (`CampoBusca.tsx`): Campo de busca com lupa, acima de uma lista ou no cabeçalho da tela. Não: Para buscar e escolher um só registro, use SeletorBusca. Ex.: `<CampoBusca rotulo="Buscar clientes" placeholder="Buscar por nome" valor={busca} aoMudar={setBusca} />`
- **CampoMensagem** (`CampoMensagem.tsx`): Caixa de resposta no rodapé de uma conversa: Enter envia, Shift+Enter quebra a linha. Não: Para texto longo de formulário, use Field com Textarea. Ex.: `<CampoMensagem rotulo="Resposta ao chamado" maximo={2000} enviando={false} bloqueio={motivo} aoEnviar={enviar} />`
- **Card** (`Card.tsx`): Caixa branca que agrupa um bloco de conteúdo. Não: Número de painel: StatCard. Não ponha Card dentro de Card. Ex.: `<Card>conteúdo</Card>`
- **CarregarMais** (`CarregarMais.tsx`): Botão no fim (ou no topo) de uma lista paginada por cursor. Não: Não serve para trocar de período: use SeletorPeriodo. Ex.: `<CarregarMais temMais={lista.hasNextPage} carregando={lista.isFetchingNextPage} aoCarregar={() => void lista.fetchNextPage()} />`
- **CartaoClicavel** (`CartaoClicavel.tsx`): Cartão inteiro que é um botão: escolher loja, conta, cliente, fluxo ou importação. Não: Cartão com botões dentro é Card. Linha de painel mestre e detalhe é ItemLista. Ex.: `<CartaoClicavel onClick={escolher}><span className="min-w-0 flex-1 truncate">Loja Centro</span></CartaoClicavel>`
- **ChavePixInput** (`ChavePixInput.tsx`): Digitar chave Pix. Descobre o tipo sozinho. Não: Só a dica do tipo: DicaTipoChave. Chave já salva: SecretField. Ex.: `<ChavePixInput chave={c} onChaveChange={setC} escolha={t} onEscolhaChange={setT} />`
- **ChipAlternar** (`ChipAlternar.tsx`): Pílula que liga e desliga, em grupo de várias escolhas (dias da semana, opções). Ponha o grupo em Field com `grupo`. Não: Uma só escolha entre poucas é SegmentedControl. Ligar uma configuração é Switch. Ex.: `<ChipAlternar marcado={ligado} aoMudar={mudar} rotulo="Segunda-feira">Seg</ChipAlternar>`
- **ConfirmDialog** (`Dialog.tsx`): Confirmar uma ação antes de fazer, em especial a que apaga ou cancela. Explicação em `children`, espera em `carregando`, botão em `textoConfirmar`. Não fecha sozinho: quem chama fecha. Não: Ação que dá para desfazer: faça e ofereça Desfazer no useToast. Ex.: `<ConfirmDialog aberto={aberto} titulo="Apagar item?" variante="destructive" onConfirmar={apagar} onCancelar={fechar} />`
- **Contador** (`Contador.tsx`): Número do cabeçalho de uma tela ("12 abertas"), com rótulo miúdo, dentro de um <dl>. Não: Cartão de métrica é StatCard. Par rótulo e valor de uma ficha é Dado. Ex.: `<dl className="flex"><Contador valor={12} rotulo="Abertos" denso /></dl>`
- **CopyLinkButton** (`CopyLinkButton.tsx`): Mostrar um link e copiar. Não: Navegar: LinkTexto ou LinkBotao. Ex.: `<CopyLinkButton link={url} rotulo="Link da loja" />`
- **Dado** (`Dado.tsx`): Par rótulo e valor dentro de um <dl>: ficha, resumo, credencial. Não: Número de destaque é StatCard ou Contador. Várias linhas com as mesmas colunas são TableResponsive. Ex.: `<dl className="grid gap-2 text-sm"><Dado rotulo="Total">R$ 10,00</Dado></dl>`
- **DateInput** (`DateInput.tsx`): Escolher uma data de negócio (AAAA-MM-DD). Não: Período em dias: SeletorPeriodo. Ex.: `<DateInput value={data} onChange={(e) => setData(e.target.value)} />`
- **Dialog** (`Dialog.tsx`): Janela sobre a tela, para formulário ou detalhe. Não: Só confirmar uma ação: ConfirmDialog. Ex.: `<Dialog aberto={aberto} onFechar={fechar} titulo="Novo item">conteúdo</Dialog>`
- **DicaTipoChave** (`ChavePixInput.tsx`): Dica do tipo de chave Pix sob um campo próprio. Não: Campo completo de chave: ChavePixInput. Ex.: `<DicaTipoChave chave={chave} />`
- **EmptyState** (`EmptyState.tsx`): Lista ou área sem nada, com o próximo passo. Dentro de um cartão, use `compacto`. Não: Falha ao carregar: ErrorState. Ex.: `<EmptyState titulo="Nenhum cliente" descricao="Os clientes aparecem no primeiro pedido." />`
- **ErrorState** (`ErrorState.tsx`): Falha ao carregar uma área. Trata o 403 sozinho. Não: Console da plataforma: AreaErroConsole. Erro de ação: Banner. Ex.: `<ErrorState aoTentarDeNovo={() => void consulta.refetch()} />`
- **Field** (`Field.tsx`): Rótulo, dica e erro de um campo. Use grupo para vários controles. Não: Caixa de marcar solta: CaixaMarcar. Ex.: `<Field label="Nome" erro={erro}><Input /></Field>`
- **FormaEntregaDialog** (`FormaEntregaDialog.tsx`): Perguntar como o cliente pagou ao marcar o pedido como entregue. Não: Outra confirmação: ConfirmDialog. Ex.: `<FormaEntregaDialog aberto codigo="A12" formaInformada={null} onEscolher={entregar} onCancelar={fechar} />`
- **GraficoBarras** (`GraficoBarras.tsx`): Comparar valores por categoria em barras, com o percentual do total. Não: Uma só proporção: MeterBar. Ex.: `<GraficoBarras dados={[{ rotulo: "Balcão", valor: 4 }]} />`
- **GraficoColunas** (`GraficoColunas.tsx`): Série no tempo (por dia, por hora) em colunas verticais. Não: Comparar categorias: GraficoBarras. Uma só proporção: MeterBar. Ex.: `<GraficoColunas resumo="Pedidos por hora" dados={[{ chave: "12", rotulo: "12h", valor: 4, dica: "12h: 4 pedidos" }]} />`
- **IconChip** (`IconChip.tsx`): Ícone num círculo colorido, ao lado de um texto que dá o significado. Não: Pessoa: Avatar. Status com texto: Badge. Ex.: `<IconChip tom="folha"><Check aria-hidden /></IconChip>`
- **InfoHint** (`InfoHint.tsx`): Explicação curta num ícone (?). Dentro de Field, use a prop dica. Não: Informação que a pessoa precisa ler sempre: texto visível ou Banner. Ex.: `<InfoHint texto="O que este número conta." />`
- **Input** (`Input.tsx`): Campo de uma linha, dentro de um Field. Não: Dinheiro: MoneyInput. Telefone: PhoneInput. Data: DateInput. Chave Pix: ChavePixInput. Ex.: `<Input value={nome} onChange={(e) => setNome(e.target.value)} />`
- **ItemLista** (`ItemLista.tsx`): Linha de uma lista que abre o detalhe ao lado (conversas, chamados). Encosta nas bordas do painel. Não: Item solto com borda própria é CartaoClicavel. Dados em colunas são TableResponsive. Ex.: `<ItemLista selecionado={id === aberto} onClick={() => abrir(id)}>...</ItemLista>`
- **LinkBotao** (`LinkBotao.tsx`): Navegação com cara de botão: rota do app (`para`) ou endereço externo (`href`). Não: Se o clique executa algo na tela, use Button. Nunca ponha Button dentro de Link. Ex.: `<LinkBotao para="/entrar">Entrar</LinkBotao>`
- **LinkTexto** (`LinkTexto.tsx`): Ação ou navegação escrita como texto sublinhado: "Remover", "Revelar", "Abrir o caixa". Não: Se deve parecer botão, use Button (ação) ou LinkBotao (navegação). Ex.: `<LinkTexto para="/pessoas">Pessoas</LinkTexto>`
- **MeterBar** (`MeterBar.tsx`): Barra fina de proporção: uso, progresso ou meta. O `rotulo` não aparece na tela: é só o nome para o leitor de tela. Não: Comparar vários valores: GraficoBarras. Ex.: `<MeterBar valor={8} max={10} rotulo="Uso do cupom" />`
- **MoneyInput** (`MoneyInput.tsx`): Digitar dinheiro. Entrega centavos. Não: Mostrar dinheiro: MoneyText. Número que não é dinheiro: Input. Ex.: `<MoneyInput value={centavos} onChange={setCentavos} />`
- **MoneyText** (`MoneyText.tsx`): Mostrar um valor em centavos como R$. Não: Quadro de painel: StatCard. Digitar: MoneyInput. Ex.: `<MoneyText centavos={1250} />`
- **OpcaoComPreco** (`OpcaoComPreco.tsx`): Opção de item (adicional, tamanho, sabor) com o acréscimo no preço, em radio ou checkbox. Não: Sem preço: CaixaMarcar. Poucas escolhas lado a lado: SegmentedControl. Ex.: `<OpcaoComPreco tipo="radio" name="tamanho" nome="Grande" precoCentavos={500} checked={v} onChange={escolher} />`
- **Pagina** (`Pagina.tsx`): Moldura de toda tela do app: título, descrição, ações e conteúdo. Não: Quadro de pedidos, cozinha, conversas, landing e páginas públicas têm desenho próprio. Ex.: `<Pagina titulo="Clientes" descricao="Quem já pediu.">conteúdo</Pagina>`
- **PainelFlutuante** (`PainelFlutuante.tsx`): Painel de apoio no canto da tela, que não bloqueia a tela e segue usável sobre um Dialog (ex.: o Guia). Não: Pedir dado ou confirmar: Dialog. Aviso curto: useToast. Preso a um botão: CamadaFlutuante. Ex.: `{ligado && <PainelFlutuante rotulo="Guia">conteúdo</PainelFlutuante>}`
- **PhoneInput** (`PhoneInput.tsx`): Digitar telefone com país. Entrega E.164. Não: Mostrar telefone protegido: TelefoneRevelavel. Ex.: `<PhoneInput value={fone} onChange={setFone} />`
- **Placeholder** (`Placeholder.tsx`): Rota que ainda não tem tela. Não: Lista vazia: EmptyState. Ex.: `<Placeholder titulo="Relatórios" />`
- **PularConteudo** (`PularConteudo.tsx`): Atalho de teclado para o conteúdo. Só nos layouts. Não: Telas não usam esta peça. Ex.: `<PularConteudo />`
- **Recolhivel** (`Recolhivel.tsx`): Conteúdo secundário que abre e fecha: lançamentos, itens cancelados, mais opções. Não: Para alternar entre áreas de mesmo peso, use Tabs. Ex.: `<Recolhivel titulo="Cancelados (2)"><ul>...</ul></Recolhivel>`
- **RodapeSite** (`RodapeSite.tsx`): Rodapé das páginas públicas do site. Não: Telas do app logado não têm rodapé. Ex.: `<RodapeSite />`
- **SecaoJanela** (`SecaoJanela.tsx`): Bloco com título miúdo dentro de uma janela de detalhe. Não: Seção de página é SectionHeader. Bloco de painel com carregamento é BlocoPainel. Ex.: `<SecaoJanela titulo="Pagamento"><p>Pix</p></SecaoJanela>`
- **SecretField** (`SecretField.tsx`): Mostrar que um dado secreto está cadastrado, só com o final. Não: Campo para digitar: Input. Telefone que o dono pode ver: TelefoneRevelavel. Ex.: `<SecretField ultimos4="1234" />`
- **SectionHeader** (`SectionHeader.tsx`): Título de um bloco dentro da página, com ícone, contagem e ação opcionais. Não: Título da página: Pagina. Ex.: `<SectionHeader titulo="Itens" meta="12 itens" />`
- **SegmentedControl** (`SegmentedControl.tsx`): Uma escolha entre 2 a 5 opções curtas. Não: Muitas opções: Select. Trocar de painel de conteúdo: Tabs. Ex.: `<SegmentedControl ariaLabel="Situação" value={v} onChange={setV} options={opcoes} />`
- **Select** (`Select.tsx`): Uma escolha entre muitas opções. Não: Até 5 opções curtas: SegmentedControl. Ex.: `<Select ariaLabel="Situação" value={v} onChange={setV} options={opcoes} />`
- **SeletorBusca** (`SeletorBusca.tsx`): Achar um registro pelo nome (conta, loja, cliente) e escolher um, com a escolha visível. Não: Lista curta e fixa é Select. Filtrar a lista da tela é CampoBusca. Ex.: `<SeletorBusca rotulo="Buscar conta" escolhido={conta} itens={itens} carregando={false} textoVazio="Nenhuma conta." aoBuscar={setTermo} aoEscolher={escolher} aoLimpar={limpar} />`
- **SeletorPeriodo** (`SeletorPeriodo.tsx`): Escolher o período em dias (últimos N dias). Não: Data exata: DateInput. Ex.: `<SeletorPeriodo dias={dias} onChange={setDias} opcoes={opcoes} />`
- **SeloSuspeito** (`ClienteSuspeito.tsx`): Marcar cliente suspeito em lista ou cartão. Não: Explicar o motivo: AlertaClienteSuspeito. Ex.: `<SeloSuspeito />`
- **Skeleton** (`Skeleton.tsx`): Carregando, no formato do conteúdo que vai aparecer. Não: Ação em andamento: prop loading do Button. Ex.: `<Skeleton className="h-24 w-full" />`
- **Spinner** (`Spinner.tsx`): Espera curta sem formato conhecido. Não: Área de conteúdo: Skeleton. Botão: prop loading. Ex.: `<Spinner />`
- **StatCard** (`StatCard.tsx`): Quadro de número num painel: dinheiro, contagem ou percentual. Não: Contador no cabeçalho da tela: Contador. Ex.: `<StatCard rotulo="Vendas" centavos={12500} carregando={isPending} />`
- **Switch** (`Switch.tsx`): Ligar e desligar algo que vale na hora. Não: Marcar opção de um formulário: CaixaMarcar. Ex.: `<Switch ligado={ativo} onMudar={setAtivo} rotulo="Item ativo" />`
- **TableResponsive** (`TableResponsive.tsx`): Lista em colunas que vira cartões quando o bloco é estreito. Não: Lista de 1 ou 2 informações por linha: lista com Card. Ex.: `<TableResponsive legenda="Clientes" colunas={colunas} linhas={linhas} chaveLinha={(l) => l.id} />`
- **Tabs** (`Tabs.tsx`): Abas que trocam o conteúdo na mesma tela. Não: Filtro de uma lista: SegmentedControl. Ex.: `<Tabs ariaLabel="Áreas" ativa={aba} aoMudar={setAba} itens={itens} />`
- **TelefoneRevelavel** (`TelefoneRevelavel.tsx`): Telefone mascarado com o botão Mostrar, auditado pela api. Não: Digitar telefone: PhoneInput. Ex.: `<TelefoneRevelavel mascarado="•••• 1234" aoRevelar={revelar} />`
- **Textarea** (`Textarea.tsx`): Texto de várias linhas, dentro de um Field. Não: Uma linha: Input. Ex.: `<Textarea value={obs} onChange={(e) => setObs(e.target.value)} />`
- **ToastProvider** (`Toast.tsx`): Já está em app/providers. Numa tela, chame useToast().mostrarToast. Não: Não monte outro. Aviso fixo: Banner. Ex.: `<ToastProvider><App /></ToastProvider>`
- **VerTaxas** (`VerTaxas.tsx`): Ver as taxas de entrega da loja ao lançar um pedido. Não: Editar zonas: telas do módulo de despacho ou da loja. Ex.: `<VerTaxas zonas={zonas} />`

<!-- indice:fim -->

Utilitários do mesmo import: `cn`, `useToast`, `useFecharDialog`, `inferirChavePix`, `ID_CONTEUDO`.

## 4. Proibido

- Recriar o que o índice já tem: botão, campo, janela, selo, abas, tabela, quadro de número.
- `<button>`, `<input>`, `<select>`, `<textarea>` e `<dialog>` crus quando existe peça.
- `window.alert`, `window.confirm` e `window.prompt`: use `useToast` e `ConfirmDialog`.
- Cor, tamanho de letra, raio ou sombra fora dos tokens.
- Biblioteca de UI externa, tema escuro e `parseFloat` de dinheiro.
- Travessão e texto sem acento.
- Calcular etapa, prazo ou fuso no cliente. A api calcula.
- Guardar ou registrar telefone, Pix, token ou convite em log, URL ou cache.

## 5. Como montar uma tela

- Comece a tela com `Pagina` (título, descrição, ações). Fora dela: quadro de pedidos, cozinha, conversas, landing e páginas públicas.
- Dentro da página, separe blocos com `SectionHeader` e `Card`. Não ponha `Card` dentro de `Card`.
- Número no cabeçalho: `Contador`. A prop `icone` faz a faixa do Despacho, com o rótulo em cima. Não crie um contador local.
- Formulário: `useState`, `Field` e os campos da biblioteca. Janela de formulário leva `alteracaoNaoSalva`.
- Editar usa a mesma janela de criar. Inicie o `useState` com o item e compare com o item em `alteracaoNaoSalva`.
- Número inteiro: `Input` com `inputMode="numeric"`. Guarde como texto e valide ao salvar.
- Dados: TanStack Query. A chamada fica em `modules/<modulo>/api.ts`, com `apiClient` e schema Zod.
- Formatação: `@/shared/format` (`formatarCentavos`, `formatarData`, `formatarHora`, `telefone`, `rotuloCliente`).
- Cargo: esconda a ação com `usePodeNaLojaAtiva` de `@/shared/tenant`. A api é quem autoriza.

### Estados obrigatórios

Toda área que carrega dados trata os 4 casos, nesta ordem:

1. Carregando (`isPending`, não `isFetching`): `Skeleton` no formato do conteúdo.
2. Erro: `ErrorState` com `aoTentarDeNovo`. Ele já trata o 403. No console da plataforma: `AreaErroConsole`.
3. Vazio: `EmptyState` com o próximo passo. Vazio de filtro tem texto próprio.
4. Conteúdo.

Ação em andamento: `loading` no `Button`. Sucesso: `useToast`. Erro de ação: `Banner tom="erro"` perto do botão.

### Modelos

Os modelos compilam. Copie o mais parecido e troque os dados.

<!-- modelos:inicio (gerado por npm run kit:indice, não edite) -->

### ModeloFormulario (`src/app/kit/modelos/ModeloFormulario.tsx`)

```tsx
// Modelo de tela: formulário em janela. Base real: modules/contas_pagar/components/FornecedorDialog.tsx.
import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ApiError } from '@/shared/api_client'
import { Banner, BotaoFecharDialog, Button, CaixaMarcar, Dialog, Field, Input, MoneyInput, Select, Textarea, useToast } from '@/shared/ui'

type Prazo = 'vista' | 'semana'
const PRAZOS: ReadonlyArray<{ value: Prazo; label: string }> = [
  { value: 'vista', label: 'À vista' },
  { value: 'semana', label: '7 dias' },
]

export function ModeloFormulario() {
  const [aberto, setAberto] = useState(false)
  return (
    <>
      <Button onClick={() => setAberto(true)}>Novo fornecedor</Button>
      {/* O formulário só existe com a janela aberta: cada abertura começa limpa. */}
      {aberto && <Janela aoFechar={() => setAberto(false)} />}
    </>
  )
}

function Janela({ aoFechar }: { aoFechar: () => void }) {
  const [nome, setNome] = useState('')
  const [minimo, setMinimo] = useState<number | null>(null)
  const [prazo, setPrazo] = useState<Prazo>('vista')
  const [obs, setObs] = useState('')
  const [avisar, setAvisar] = useState(true)
  const [erroNome, setErroNome] = useState<string>()
  const { mostrarToast } = useToast()
  const cliente = useQueryClient()
  const salvar = useMutation({
    mutationFn: async () => undefined, // no módulo real: apiClient.post(...)
    onSuccess: async () => {
      // Atualiza a lista atrás da janela.
      await cliente.invalidateQueries({ queryKey: ['kit', 'lista'] })
      mostrarToast('Fornecedor cadastrado.')
      aoFechar()
    },
  })

  return (
    <Dialog aberto onFechar={aoFechar} titulo="Novo fornecedor" className="max-w-lg" alteracaoNaoSalva={nome !== '' || obs !== '' || minimo !== null}>
      <form
        noValidate
        className="flex flex-col gap-4 text-left"
        onSubmit={(e) => {
          e.preventDefault()
          if (!nome.trim()) return setErroNome('Informe o nome do fornecedor.')
          salvar.mutate()
        }}
      >
        <Field label="Nome" erro={erroNome}>
          <Input value={nome} onChange={(e) => { setNome(e.target.value); setErroNome(undefined) }} autoComplete="organization" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Pedido mínimo" dica="Opcional.">
            <MoneyInput value={minimo} onChange={setMinimo} />
          </Field>
          <Field label="Prazo">
            <Select ariaLabel="Prazo" value={prazo} onChange={setPrazo} options={PRAZOS} />
          </Field>
        </div>
        <Field label="Observações">
          <Textarea rows={3} value={obs} onChange={(e) => setObs(e.target.value)} />
        </Field>
        <CaixaMarcar rotulo="Avisar quando a conta vencer" checked={avisar} onChange={(e) => setAvisar(e.target.checked)} />
        {salvar.isError && <Banner tom="erro">{salvar.error instanceof ApiError ? salvar.error.message : 'Não foi possível salvar.'}</Banner>}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" loading={salvar.isPending}>Cadastrar</Button>
          <BotaoFecharDialog>Cancelar</BotaoFecharDialog>
        </div>
      </form>
    </Dialog>
  )
}
```

### ModeloLista (`src/app/kit/modelos/ModeloLista.tsx`)

```tsx
// Modelo de tela: lista com busca, ações por linha e apagar. Base real: modules/clientes/pages/Clientes.tsx.
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus, Trash2, Users } from 'lucide-react'
import { Badge, BotaoIcone, Button, CampoBusca, ConfirmDialog, EmptyState, ErrorState, MoneyText, Pagina, Skeleton, TableResponsive, useToast, type ColunaTabela } from '@/shared/ui'

interface Item {
  id: string
  nome: string
  total_centavos: number
  ativo: boolean
}

// Colunas sem ação ficam fora do componente. A tabela vira cartões quando o bloco fica estreito.
const COLUNAS: ReadonlyArray<ColunaTabela<Item>> = [
  { chave: 'nome', titulo: 'Nome', principal: true, render: (i) => i.nome },
  { chave: 'total', titulo: 'Total', alinhar: 'direita', render: (i) => <MoneyText centavos={i.total_centavos} /> },
  { chave: 'situacao', titulo: 'Situação', render: (i) => <Badge tom={i.ativo ? 'sucesso' : 'neutro'}>{i.ativo ? 'Ativo' : 'Arquivado'}</Badge> },
]

// No módulo real, fica em modules/<mod>/api.ts e usa apiClient com o schema Zod.
async function buscar(): Promise<Item[]> {
  return [
    { id: '1', nome: 'Distribuidora Sol', total_centavos: 45900, ativo: true },
    { id: '2', nome: 'Açougue do Bairro', total_centavos: 12050, ativo: false },
  ]
}

export function ModeloLista() {
  const [busca, setBusca] = useState('')
  const lista = useQuery({ queryKey: ['kit', 'lista'], queryFn: buscar })
  const itens = (lista.data ?? []).filter((i) => i.nome.toLowerCase().includes(busca.trim().toLowerCase()))
  const [apagando, setApagando] = useState<Item | null>(null)
  const cliente = useQueryClient()
  const { mostrarToast } = useToast()
  const apagar = useMutation({
    mutationFn: async (id: string) => void id, // no módulo real: apiClient.del(...)
    onSuccess: async () => {
      setApagando(null) // o ConfirmDialog não fecha sozinho
      mostrarToast('Fornecedor apagado.')
      await cliente.invalidateQueries({ queryKey: ['kit', 'lista'] })
    },
    onError: () => mostrarToast('Não foi possível apagar.', { tom: 'erro' }),
  })
  // Ações: última coluna, só com BotaoIcone. O rótulo diz de qual item é.
  const colunas: ReadonlyArray<ColunaTabela<Item>> = [
    ...COLUNAS,
    {
      chave: 'acoes',
      titulo: 'Ações',
      alinhar: 'direita',
      ocultarRotuloMobile: true,
      render: (i) => (
        <span className="flex justify-end gap-1">
          <BotaoIcone rotulo={`Editar ${i.nome}`}>
            <Pencil className="size-4" aria-hidden />
          </BotaoIcone>
          <BotaoIcone variante="perigo" rotulo={`Apagar ${i.nome}`} onClick={() => setApagando(i)}>
            <Trash2 className="size-4" aria-hidden />
          </BotaoIcone>
        </span>
      ),
    },
  ]

  return (
    <Pagina
      titulo="Fornecedores"
      descricao="De quem a loja compra."
      classNameAcoes="w-full flex-wrap sm:w-auto"
      acoes={
        <>
          <CampoBusca rotulo="Buscar fornecedor" placeholder="Buscar por nome" valor={busca} aoMudar={setBusca} className="min-w-0 flex-1 sm:w-64" />
          <Button>
            <Plus className="size-4" aria-hidden /> Novo
          </Button>
        </>
      }
    >
      {lista.isPending && (
        <div aria-busy="true" aria-label="Carregando fornecedores" className="flex flex-col gap-3">
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
        </div>
      )}
      {lista.isError && <ErrorState aoTentarDeNovo={() => void lista.refetch()} />}
      {lista.isSuccess && itens.length === 0 && (
        <EmptyState
          icone={<Users className="size-7" aria-hidden />}
          titulo={busca ? 'Nenhum fornecedor encontrado' : 'Ainda sem fornecedores'}
          descricao={busca ? 'Tente outro nome.' : 'Cadastre o primeiro em "Novo".'}
        />
      )}
      {itens.length > 0 && <TableResponsive legenda="Lista de fornecedores" colunas={colunas} linhas={itens} chaveLinha={(i) => i.id} />}
      <ConfirmDialog
        aberto={apagando !== null}
        titulo={`Apagar ${apagando?.nome ?? ''}?`}
        textoConfirmar="Apagar"
        variante="destructive"
        carregando={apagar.isPending}
        onConfirmar={() => apagando && apagar.mutate(apagando.id)}
        onCancelar={() => setApagando(null)}
      >
        Esta ação não volta.
      </ConfirmDialog>
    </Pagina>
  )
}
```

### ModeloPainel (`src/app/kit/modelos/ModeloPainel.tsx`)

```tsx
// Modelo de tela: painel de números. Base real: modules/dashboard/pages/Dashboard.tsx.
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ShoppingBag, Wallet } from 'lucide-react'
import { Card, ErrorState, GraficoBarras, Pagina, SectionHeader, SeletorPeriodo, StatCard } from '@/shared/ui'

const PERIODOS = [
  { dias: 7, rotulo: '7 dias' },
  { dias: 30, rotulo: '30 dias' },
]

// No módulo real: apiClient.get com o período. Valor null = o cargo não pode ver o número.
async function buscar(dias: number) {
  return {
    pedidos: dias * 6,
    faturamento_centavos: dias * 41250,
    origens: [
      { rotulo: 'WhatsApp', valor: dias * 4 },
      { rotulo: 'Balcão', valor: dias * 2 },
    ],
  }
}

export function ModeloPainel() {
  const [dias, setDias] = useState(7)
  const painel = useQuery({ queryKey: ['kit', 'painel', dias], queryFn: () => buscar(dias) })
  const d = painel.data

  return (
    <Pagina titulo="Resumo" descricao="Números do período." acoes={<SeletorPeriodo dias={dias} onChange={setDias} opcoes={PERIODOS} />}>
      {painel.isError ? (
        <ErrorState aoTentarDeNovo={() => void painel.refetch()} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            {/* carregando={isPending}: o quadro mostra o esqueleto sem sumir da grade. */}
            <StatCard rotulo="Faturamento" destaque tom="folha" iconeEmChip icone={<Wallet className="size-4" aria-hidden />} centavos={d?.faturamento_centavos} carregando={painel.isPending} />
            <StatCard rotulo="Pedidos" iconeEmChip icone={<ShoppingBag className="size-4" aria-hidden />} valor={d?.pedidos} carregando={painel.isPending} />
          </div>
          <Card className="mt-6 flex flex-col gap-4">
            <SectionHeader titulo="Por origem" />
            <GraficoBarras dados={d?.origens ?? []} vazio="Nenhum pedido neste período." />
          </Card>
        </>
      )}
    </Pagina>
  )
}
```

### ModeloQuadro (`src/app/kit/modelos/ModeloQuadro.tsx`)

```tsx
// Modelo de tela: quadro por etapa. Base real: modules/pedidos (Pedidos.tsx e ColunaKanban.tsx).
// Quadro, cozinha e conversas têm desenho próprio: não usam o <Pagina>.
import { useState } from 'react'
import { Badge, Button, Card, cn, SegmentedControl } from '@/shared/ui'

type Etapa = 'novo' | 'preparo' | 'pronto'
const ETAPAS: ReadonlyArray<{ value: Etapa; label: string }> = [
  { value: 'novo', label: 'Novos' },
  { value: 'preparo', label: 'Em preparo' },
  { value: 'pronto', label: 'Prontos' },
]
const CARTOES = [
  { id: 'A12', cliente: 'Marina', etapa: 'novo' as Etapa },
  { id: 'A11', cliente: 'Rui', etapa: 'preparo' as Etapa },
]

export function ModeloQuadro() {
  const [ativa, setAtiva] = useState<Etapa>('novo')
  return (
    <div>
      <header className="border-b border-linha pb-4">
        <h1 className="text-2xl text-salvia md:text-3xl">Pedidos</h1>
      </header>
      {/* A medida é a largura do bloco (@container), não a da tela: há menu lateral. */}
      <div className="@container mt-4">
        <SegmentedControl ariaLabel="Etapa" value={ativa} onChange={setAtiva} options={ETAPAS} preencher className="mb-3 @3xl:hidden" />
        <div className="grid gap-3 @3xl:grid-cols-3">
          {ETAPAS.map((e) => {
            const itens = CARTOES.filter((c) => c.etapa === e.value)
            return (
              <Card key={e.value} role="region" aria-label={e.label} className={cn('min-w-0 flex-col gap-2.5 bg-papel-2 p-2.5 @3xl:flex', ativa === e.value ? 'flex' : 'hidden')}>
                <h2 className="hidden font-sans text-base font-bold @3xl:block">
                  {e.label} <Badge>{itens.length}</Badge>
                </h2>
                {itens.length === 0 && <p className="rounded-card border border-dashed border-linha px-2 py-7 text-center text-sm text-tinta-2">Nenhum pedido aqui</p>}
                {itens.map((c) => (
                  <Card key={c.id} className="flex flex-col gap-2 p-3">
                    <p className="text-sm font-bold text-tinta">{c.id} · {c.cliente}</p>
                    <Button variante="secondary">Ver pedido</Button>
                  </Card>
                ))}
              </Card>
            )
          })}
        </div>
      </div>
    </div>
  )
}
```

<!-- modelos:fim -->

## 6. Telas e toque

Confira em 390 (celular), 820 (tablet) e 1440 (computador). O tablet é prioridade alta.

- A partir de `md` (768 px) o app mostra o menu lateral. Por isso, no tablet o conteúdo é estreito.
- Bloco que depende da própria largura usa `@container` e `@xl:`, `@3xl:`. Não use a largura da janela.
- Sem rolagem horizontal da página. Tabela: `TableResponsive`.
- Toque: alvo de 44 px com `pointer-coarse:`. No computador o desenho fica compacto.
- Nada depende só de hover. Cor nunca é o único sinal: escreva o texto junto.
- Navegação por teclado com foco visível (`focus-visible:outline-salvia`). Ícone sem texto leva `aria-label`.
- Use só recurso disponível em todos os navegadores há cerca de 2 anos e meio. Confirme no Modern Web Guidance.

### O que abre por cima da tela

O `Dialog` fica na camada superior do navegador: ele cobre e bloqueia tudo o que está fora dele, com qualquer `z-index`.

- Calendário, dica, lista ou menu que abre dentro de uma janela: use `CamadaFlutuante` (o `DateInput` e o `InfoHint` já usam).
- Não use `createPortal`: o lint reprova. Não use `absolute` dentro de janela: a rolagem da janela corta.
- Teste dentro de um `Dialog`: aparece na frente, aceita clique, e o Esc fecha só o que está por cima.

## 7. Marca (descrição do que o app mostra hoje)

Não há manual de marca em arquivo. Esta seção descreve o código. Na dúvida, pergunte ao dono.

- Nome do sistema visual: "Calmo Editorial". A ideia é "lembrete educado, papelaria fina", nunca tom de fintech.
- Fundo creme com grão de papel, verde profundo (lembra o WhatsApp), títulos com serifa.
- Botões em pílula. Divisórias finas. Sombra discreta.
- Logo: `BellLogo` (sino num círculo, `text-dourado`) com "whaviso" em minúsculas e `font-display`.
- Ícones: `lucide-react`, em geral com `strokeWidth={1.75}`.
- Voz: calma e direta, sem alarme. Diga o que aconteceu e o que fazer. Linguagem neutra de gênero.
- Cada loja troca a cor de marca. Dourado, âmbar, verde de sucesso e terroso não mudam com a loja.
- Dúvida aberta: as regras de uso do logo (área de respiro, fundos permitidos) não estão definidas.

## 8. Conferência final

1. `npm run kit:medir -- <modulo> --detalhe`: nenhuma infração no que você criou ou mudou. Fora de `modules/`, o nome é `app` ou `shared/<pasta>`. Sem saída possível? Escreva na linha `kit-excecao: <motivo>`. Não use `eslint-disable`.
2. `npm run kit:indice -- --conferir`: o guia está em dia.
3. `npm run lint`, `npm run typecheck` e os testes do módulo (`npx vitest run src/modules/<modulo>`).
4. A tela em 390, 820 e 1440, com carregando, vazio, erro e um conteúdo longo. Olhe os prints.
5. Teclado: percorra com Tab, abra e feche a janela com Esc.

## 9. A trava no lint

A trava está ligada: `npm run lint` reprova tela fora do padrão. O CI roda o mesmo lint antes do deploy.
As regras ficam em `eslint.kit.mjs` e `eslint-kit/`. Para contar por módulo: `npm run kit:medir -- <modulo> --detalhe`.

### O que a trava barra

- `<button>`, `<input>`, `<select>`, `<textarea>`, `<table>` e `<dialog>` crus. A exceção é `<input type="hidden">`.
- `role="dialog"`, `"alertdialog"`, `"switch"`, `"tab"` ou `"checkbox"` escrito num elemento HTML.
- Classes que imitam `Card`, `Badge` ou `Button` num elemento comum.
- Componente com o nome de uma peça, ou com um sinônimo (`Modal`, `Selo`, `Tabela`), que não usa a peça.
- Cor fora dos tokens: hex, `rgb()`, cor arbitrária e paleta do Tailwind (`text-red-600`, `bg-white`).
- Cor viva em texto (`text-folha`, `text-barro`, `text-ambar`, `text-dourado`): use a variante `-texto`.
- Letra, sombra, canto ou espaçamento arbitrário (`text-[13px]`, `rounded-[3px]`, `p-[7px]`).
- `kit-excecao` sem motivo e `eslint-disable` de regra `kit/`.
- `eslint-disable`, `-line` ou `-next-line` sem nome de regra, e `/* eslint kit/...: off */`. Vale também nos testes.

Canto e sombra da escala padrão (`rounded-md`, `shadow-lg`) e as dúvidas de cor geram só aviso.

### O que a trava não vê

A revisão de quem escreve a tela continua a cobrir estes casos:

- CSS puro (arquivos `.css`).
- O código de `shared/ui`, os testes, `src/qa` e `src/dev`.
- Classe montada por concatenação (`'text-' + cor`).
- `div` ou `span` com `onClick` no lugar de um botão.
- Cópia de peça com outro nome.
- Layout diferente do padrão: ordem, espaçamento e estados de carregando, erro e vazio.
- `<a>` sublinhado e `<details>` feitos à mão (use `LinkTexto` e `Recolhivel`).

### Falta uma peça

Não monte a peça na tela. Acrescente uma prop ou variante à peça parecida, ou crie a peça em `src/shared/ui` (seção 1).

### Como pedir exceção

Escreva o motivo concreto, com pelo menos 10 letras, na linha acusada ou na linha de cima:

```tsx
{/* kit-excecao: abas do kanban, composição só de pedidos */}
<button type="button">
```

A exceção é rara e vale só em 3 casos:

1. Cor oficial de marca de terceiro (ex.: logo do Google).
2. Acusação errada da regra.
3. Composição que fica no módulo: menu de filtro de conversas, menus do AppShell, sliders da landing e envio de arquivo.
   Também: passo a passo, abas do kanban, ações do `CardPedido`, contador de quantidade do salão e cartões de filtro ou de escolha.

Antes da exceção, tente a peça e tente uma variante.
