# Base comum do enxame: kit de interface do whaviso

Todo agente lê este arquivo inteiro antes de mexer em qualquer coisa. Só o orquestrador edita este arquivo.

## Objetivo

Toda tela do whaviso usa uma biblioteca única. Nenhuma tela inventa layout, cor ou componente.
Primeiro, o enxame corrige as telas que existem. Depois, a trava liga e barra o que fugir do padrão.

## Decisões do dono (não reabra)

- Biblioteca única: `frontend/src/shared/ui`. Sem biblioteca de UI externa nova.
- A trava liga só depois que as telas antigas estiverem corrigidas. Até lá, `frontend/eslint.config.mjs` não muda.
- O verde lembra o WhatsApp: não se afaste dele. Âmbar e verde de texto ficam no meio-termo:
  - `ambar-texto` #946000, para letra pequena;
  - `ambar-numero` #a26e1b, só para texto grande (24 px, ou 18,66 px em negrito), porque o contraste dele fica entre 3 e 4,5;
  - `folha-texto` #367052, `barro-texto` #984d3a, `linha-campo` #8f8674, `dourado-texto` #7d5a06.
- Fundos, botões e ícones decorativos não mudam de cor.
- Toque de 44 px em celular e tablet, compacto no computador. Tablet é prioridade alta. Sem tema escuro.
- Navegadores: só recursos disponíveis em todos há cerca de 2 anos e meio.
- O visual "Calmo Editorial" continua. É troca de peça, não redesenho.

## A regra da biblioteca

Antes de criar qualquer elemento visual, siga esta ordem:

1. Procure em `frontend/GUIA-UI.md` (índice) e em `shared/ui`. Se o guia ainda não existir, leia `shared/ui/index.ts`.
2. Existe: use.
3. Existe parecido: acrescente uma prop ou variante à peça. Não copie a peça.
4. Não existe, e é elemento de interface genérico: crie em `shared/ui`, com os tokens de `index.css` e o guia do Modern Web Guidance.
5. Composição com regra de um só módulo (ex.: o cartão de um pedido) fica no módulo, montada só com peças e tokens da biblioteca.

Módulo nunca importa módulo.

### Reserva: como dois agentes não criam a mesma peça

- Criar o arquivo é a reserva. No Git Bash: `(set -C; : > frontend/src/shared/ui/<Peca>.tsx)`.
- O comando falhou porque o arquivo existe? Outro agente já reservou. Leia o arquivo e use a peça dele.
- Antes de reservar, confira também nomes parecidos (ex.: `StatCard` e `Contador` já são os quadros de número).
- Escreva o cabeçalho logo depois de reservar e commite a peça assim que ela passar nos testes, antes de usar nas telas.
- Mudou uma peça que já existe? Leia de novo o arquivo antes de editar, mude só o necessário, mantenha as props antigas e commite na hora.

### Cabeçalho obrigatório de toda peça

O índice do guia é gerado destes comentários. Ninguém escreve o índice à mão.

```tsx
/**
 * @peca NomeDaPeca
 * @use Quando usar, em uma frase.
 * @nao Quando não usar, e qual peça usar no lugar.
 * @exemplo <NomeDaPeca prop="valor" />
 */
```

## Regras de trabalho em paralelo

- Cada arquivo tem um só dono por vez. Edite só o que o seu prompt lista. Exceção: `shared/ui`, com as regras acima.
- Precisa de mudança em arquivo de outro agente? Deixe um recado: `checklist-agents recado A<n> "<até 160 caracteres>"`.
- `tsc` ou teste falhou em arquivo de outro agente? Pode ser trabalho em andamento. Não conserte: confira de novo depois.
- Um commit por item pronto e conferido: `git add -- <arquivo novo>` e `git commit -m "..." -- <caminhos>`.
  Antes, rode `git diff -- <caminhos>` e confirme que só há mudança sua.
- Nunca: `git add -A`, push, reset, amend, rebase, stash, checkout de arquivo alheio, `Co-Authored-By`, citação a IA.
- Se um hook bloquear uma ação, não contorne: relate.
- Textos e comentários em português, com todos os acentos e sem travessão.

## Conferência

- A cada item: lint, `tsc` e testes relacionados. Teste que quebrou por mudança correta: atualize sem enfraquecer.
- Suíte inteira do front: só quando o seu prompt pedir. Ela fica instável com a máquina cheia. Falhou por prazo? Repita o arquivo isolado e relate os dois resultados.
- A máquina tem 4 núcleos e atende 7 agentes. Rode 1 processo pesado por vez (medidor, `tsc`, lint ou vitest). No vitest, use `--maxWorkers=2` e só os testes das suas pastas. Script de medição: cerca de 1 minuto. Não pule verificação para ganhar tempo.
- Telas: use o laboratório comum (seção abaixo). Não suba outro laboratório. Confira em 390, 820 e 1440. Olhe os prints: a medição não vê sobreposição.
- Atenção: o api e o zap de dev apontam para o Supabase CLOUD. Não grave, não envie mensagem e não rode migration contra o cloud.
- Pare só os processos que você iniciou, pelo PID. Antes de apagar algo que não criou, olhe o conteúdo e relate.

## Mapa: padrão feito à mão → peça certa

O número é a contagem aproximada de usos antes do enxame. Os exemplos ficam em `frontend/src/modules/` (salvo `app/`), e a linha pode ter mudado: procure pelo padrão. As props de cada peça estão no arquivo dela, em `shared/ui`.

| Padrão feito à mão | Peça | Exemplos |
| --- | --- | --- |
| Botão pequeno de texto (6) | `Button tamanho="sm"` | conversas/PainelConversa, llm/ConfigNode |
| Botão só com ícone (18) | `BotaoIcone` | despacho/CorridaCard, salao/MesaCard |
| `<a>`, `<Link>` ou `<button>` sublinhado (20) | `LinkTexto` | contas_pagar/FornecedorDialog, caixa/FiadoSecao |
| Link com cara de botão, ou `Button` dentro de `Link` (12) | `LinkBotao` | landing/Planos, app/AppShell |
| Input com lupa (7 módulos) | `CampoBusca` | conversas/ListaConversas, fidelidade/SaldoCliente |
| "Ver mais", "Carregar mais" (9) | `CarregarMais`, com `rotulo` para outro texto | crm/Crm, avaliacoes/Avaliacoes, conversas/PainelConversa |
| `<details>` à mão (6) | `Recolhivel` | contas_pagar/PainelAcerto, cardapio/GrupoDialog |
| Textarea com botão de enviar (3) | `CampoMensagem` | conversas/Composer, plataforma_suporte/PainelChamado |
| Bolha de conversa (4) | `BolhaMensagem` | conversas/Mensagem, VisualizadorConversas |
| Linha de lista que abre o detalhe (4) | `ItemLista` | conversas/ItemConversa, plataforma_suporte/FilaChamados |
| Cartão inteiro clicável (7) | `CartaoClicavel` | pedidos/PedidoNovoDialog, llm/ListaFluxos |
| Pílula que liga e desliga (4) | `ChipAlternar` | promocoes/PromocaoDialog, lojas/EditorAgendamento |
| Buscar pelo nome e escolher um (2) | `SeletorBusca` | plataforma_cobranca/SeletorConta |
| Par rótulo e valor num `<dl>` (7) | `Dado` | contas_pagar/PainelAcerto, plataforma_funil/ProspectoDialog |
| Título miúdo dentro de janela (3) | `SecaoJanela` | plataforma_funil/ProspectoDialog, pedidos/DetalhePedidoDialog |
| Cartão com título, erro e carregamento (2) | `BlocoPainel` | dashboard/Secao |
| Número com ícone numa faixa | `Contador icone` | despacho/Despacho (já trocado) |
| Submit escondido para o botão do rodapé da janela | `<Button type="submit" form={id}>` | caixa, canais, plataforma_numeros |
| `textarea` e `select` à mão | `Textarea`, `Select` | salao/ComandaPanel |
| Campo de copiar | `CopyLinkButton` | |
| Aviso em faixa | `Banner`; falha ao carregar: `ErrorState` | |
| Linha de radio ou checkbox com nome e preço (2 módulos) | `OpcaoComPreco`, ainda por criar | salao/LancarItemDialog, pedidos/PedidoNovoDialog |

- `OpcaoComPreco`: quem chegar primeiro reserva e cria, com `tipo` (`radio` ou `checkbox`), nome, preço em centavos e toque de 44 px. O outro usa.
- Trocar `role="switch"` por `ChipAlternar` muda o papel para o leitor de tela. Se a ação liga uma configuração que vale na hora, a peça é `Switch`.
- Ficam no módulo, montados com peças e tokens: menu de filtro de conversas, menus do AppShell, sliders da landing, envio de arquivo, passo a passo, abas do kanban, ações do CardPedido, contador de quantidade do salão, cartões de filtro de resumos e cartões de escolha da disponibilidade.

## Defeitos abertos, para o dono do território `suporte`

- Em 390 px, o título do chamado corta cedo por causa do botão "Marcar resolvido".
- Em 390 px, o campo de resposta fica atrás da barra inferior até a pessoa rolar.

## Textos fracos abertos, para os donos dos territórios

- `conversas/components/ItemConversa.tsx`: "Você:" usa `text-tinta-2/70` (contraste 3,02). Use `text-tinta-2`, sem opacidade.
- `pessoas/pages/Pessoas.tsx`: "Não informado" sai com opacidade (contraste 2,42 a 2,5). Use `text-tinta-2`, sem opacidade.
- Regra geral: texto que a pessoa precisa ler não leva opacidade. Fundo de sucesso é `bg-folha-claro`, fixo. `bg-salvia-claro` segue a cor da loja.
- Não ponha `text-ambar-texto` em fundo `dourado-claro` nem em `ambar/10` sobre `papel-2`: o contraste fica abaixo de 4,5.

## Territórios

Cada agente edita só as suas pastas, e os testes seguem a pasta. `shared/ui` é comum, com a regra de reserva. Os caminhos ficam em `frontend/src/`; sem prefixo, a pasta é de `modules/`.

| T | Agente | Pastas | Erros |
| --- | --- | --- | --- |
| T1 base e app | A10 | `app/`, `main.tsx`, `shared/tenant`, `shared/auth`, `shared/permissoes`, auth, acessos, acessos_login, dashboard, custos | 63 |
| T2 pedidos e salão | A11 | pedidos, salao, kds, `shared/realtime`, `shared/format`, `shared/api_client`, `shared/supabase`, `shared/contracts` | 45 |
| T3 entrega e lojas | A12 | despacho, lojas, pessoas, motoboys_conta, `shared/mapa`, `shared/cep`, `shared/convite` | 62 |
| T4 IA e conversas | A13 | llm, conversas, canais, avaliacoes, `shared/meta_signup` | 49 |
| T5 suporte e plataforma | A14 | suporte e todas as `plataforma_*` | 47 |
| T6 vitrine e gestão | A15 | landing, relatorios, contas_pagar, cardapio, estoque, clientes, caixa, fidelidade, pagamentos, promocoes, campanhas, equipe, fiscal, onboarding, agendamento, legal, `shared/fiado` | 45 |

- `app/kit/prova_tmp/` espera decisão do dono: não edite, não apague, não commite. Desconte os achados dela.
- `frontend/GUIA-UI.md` tem um índice gerado. Quem criar ou mudar o cabeçalho de uma peça roda `npm run kit:indice` e commita o guia junto com a peça, na hora.
- `app/kit/Kit.tsx` é do T1, mas quem cria uma peça acrescenta o exemplo dela ali. Leia de novo antes de editar e commite na hora.

## Quando usar `kit-excecao`

- A exceção é rara. Vale só para: item da lista "Ficam no módulo", cor oficial de marca de terceiro (ex.: logo do Google) e acusação errada da regra.
- Escreva o motivo concreto na linha: `kit-excecao: abas do kanban, composição só de pedidos`. "Não dá" não é motivo.
- Antes da exceção, tente a peça e tente uma variante. Relate toda exceção na resposta final.

## Laboratório comum (dono: A16)

Um só laboratório local serve a todos. Ele tem banco local e dados fictícios. Nada toca o Supabase cloud.

- `http://localhost:5411`: o front ANTES do enxame (commit `014f9980`), parado no tempo.
- `http://localhost:5412`: o front AGORA, com o código do disco. Outro agente pode estar no meio de uma edição: tela quebrada? Espere 1 minuto e repita.
- Print: `node .claude/kit-ui/fonte/print.cjs <antes|agora> <rota> <390|820|1440> <pasta-de-saida>`. O cabeçalho do script explica as opções, inclusive como abrir uma janela.
- Grave os prints em `scratchpad/a<n>`, nunca no repo.
- Comece pelo código. O laboratório demora alguns minutos para subir. Os dois endereços respondem 200 quando ele está pronto.
- Abra janelas à vontade, mas não salve nem apague dados: os outros usam a mesma base.
- O laboratório caiu? Deixe recado para o orquestrador na sua resposta final ou espere. Não suba outro.
- Atenção: a pasta `scratchpad/a16` tem uma junção para `frontend/node_modules`. Não apague essa pasta com remoção recursiva: ela pode apagar as dependências reais do front. No fim, o orquestrador derruba o laboratório e remove a junção antes.

## Trocar a peça sem perder comportamento (achado na primeira entrega)

Em Conversas, o texto digitado passou a morar dentro da peça. Quando o bloqueio aparecia, a peça saía da tela e o rascunho sumia. O teste e o print não viram. Antes de fechar um item, compare o código antigo com o novo:

- Estado que foi para dentro da peça: a peça sai da tela por alguma condição? O que a pessoa digitou precisa sobreviver, como antes.
- Área clicável: se a linha inteira clicava, ela continua clicando.
- Continua igual: `disabled`, `type="submit"`, foco inicial, atalhos de teclado, `aria-*`, texto do leitor de tela e proteção contra clique duplo.
