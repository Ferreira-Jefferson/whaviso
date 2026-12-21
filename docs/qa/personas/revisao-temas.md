# Temas comuns da revisão de simplicidade

As 8 trilhas das personas têm 41 temas com trabalho a fazer. Os 5 primeiros
são defeitos que afetam de 4 a 6 personas. Cada um tem uma causa só no backend.

Este documento junta os pontos da revisão que pedem a mesma mudança. A chave de
cada tema é o valor de `revisao.chave` nas trilhas (`docs/qa/personas/trilha/`).
O campo `comum_a` lista as personas que têm pelo menos um ponto com a chave.
Os números das perguntas vêm de [revisao-perguntas.md](revisao-perguntas.md).

## Como ler

- **Ordem:** primeiro o defeito ativo que afeta mais personas. Depois o que corta
  mais passos do usuário. Por fim, a manutenção do código.
- **Personas:** a lista diz quem tem um ponto do tema. "Ativo em" diz quem tem um
  ponto `corrigir`, `simplificar` ou `remover`. As outras têm o ponto `ok` como
  evidência.
- **Abordagem:** `deterministico` é regra no código. `llm` é o modelo de
  linguagem. `tela` muda só o front. `reusar_dado` usa um dado que o sistema já tem.
- **Decisão do dono:** o que o dono do produto escolhe antes da implementação.

## Parte 1: defeitos ativos

### 1. O pedido cancelado é um problema, e cada tela separa o cancelamento à mão

- **Chave:** `pedido-cancelado-como-problema`
- **Personas:** cida, kenji, patricia, marcos, joana, diego. Ativo nas 6.
- **Como está:** o banco grava o cancelado como problema do tipo cancelamento.
  Cada tela, contagem, caixa, acerto e relatório filtra `problema_tipo`. São 37
  trechos em 17 arquivos. O cancelado já apareceu como problema em 4 personas.
- **Sugestão:** crie o status `cancelado` no pedido, com migration e backfill
  dos pedidos com `problema_tipo` cancelamento. Cada consulta filtra pelo status.
  Apague os 37 filtros antigos.
- **Abordagem:** determinístico. O status é um dado fixo do pedido. Não há
  intenção a entender.
- **Ganho:** contagens certas sem filtro extra. Um defeito a menos em cada tela
  nova.
- **Perguntas:** 20, 21, 25, 29, 38.
- **Decisão do dono:** o sinal devolvido no cancelamento vira uma linha "a
  devolver" no caixa?

### 2. A ficha do cliente e o caixa calculam o fiado por regras diferentes

- **Chave:** `fiado-regra-unica`
- **Personas:** cida, kenji, patricia, marcos, joana, tania. Ativo nas 6.
- **Como está:** a ficha e o caixa somam o fiado em aberto com consultas
  diferentes. Na Joana, os dois valores divergiram (joana-r11-005, joana-r12-001).
  A baixa do fiado existe só no caixa.
- **Sugestão:** crie uma função no banco que diz o fiado em aberto de cada
  cliente. A ficha, o caixa (Quem deve e Fiado marcado neste turno) e a baixa
  leem essa função. A ficha ganha o botão Receber fiado, que abre a mesma baixa
  do caixa.
- **Abordagem:** determinístico. Dívida é soma de valores. A regra precisa dar
  sempre o mesmo número.
- **Ganho:** o mesmo fiado em toda tela. O dono recebe o fiado na própria ficha.
- **Perguntas:** 13, 21, 25, 1, 22.
- **Decisão do dono:** o pedido em problema conta como dívida de fiado?

### 3. O atendente não entende resposta livre fora das palavras exatas

- **Chave:** `atendente-texto-livre`
- **Personas:** cida, kenji, patricia, marcos, joana. Ativo nas 5.
- **Como está:** só a confirmação final aceita texto livre. Nos passos de tipo,
  endereço, pagamento, bairro e item, "pix", "dinheiro" ou "Limão" repetem a
  pergunta. Na 3ª falha, a conversa vai ao humano. O pedido de humano transfere
  "quero 2 marmitas pra gente" (joana-r10-003). O código tem 4 normalizações de
  texto diferentes.
  A confirmação já usa a LLM com falha fechada (`classificarConfirmacao`) e
  funciona (cida-r22-001).
- **Sugestão:** ponha um casador único em `@whaviso/shared`, usado por todo node
  de lista, pela confirmação e pelo pedido de humano. Ele normaliza o texto
  (acento, maiúscula, letras repetidas) e casa com o rótulo e os sinônimos de
  cada opção. O que não casa vai à LLM, com saída enum Zod dos ids oferecidos e
  falha fechada. Sem LLM ou sem casar, o atendente repete a pergunta com as
  opções.
- **Abordagem:** determinístico e LLM. A regra resolve a maior parte, sem custo.
  A LLM entra só no resto, e a saída enum impede uma ação inventada.
- **Ganho:** menos conversas paradas e menos chamadas ao humano. Uma regra de
  texto no lugar de 4.
- **Perguntas:** 16, 4, 21, 25, 5.
- **Decisão do dono:** a loja sem chave de IA fica só com o casador e a repetição
  da pergunta?

### 4. O Dashboard e os Relatórios somam o faturamento por caminhos diferentes

- **Chave:** `faturamento-fonte-unica`
- **Personas:** cida, kenji, patricia, marcos, tania. Ativo nas 5.
- **Como está:** o Dashboard, os Relatórios e Mais vendidos somam o faturamento
  em consultas diferentes. Na Cida, os números divergiram (cida-r21-002). A
  diferença até o caixa aparece só num aviso.
- **Sugestão:** crie uma função no banco que calcula o faturamento: pedidos
  entregues e comandas do salão, com a taxa de entrega numa linha própria. As 3
  telas leem essa função. Os Relatórios mostram a ponte até o caixa: faturamento,
  mais sinais, mais fiado recebido. A api devolve as parcelas.
- **Abordagem:** determinístico. É soma de valores. O dono precisa ver o mesmo
  número em toda tela.
- **Ganho:** um número só de faturamento, e a diferença para o caixa explicada.
- **Perguntas:** 25, 13, 20, 21, 7.
- **Decisão do dono:** a taxa de entrega entra no faturamento ou fica numa linha
  à parte?

### 5. A tela mostra ação que a api nega para o cargo

- **Chave:** `permissao-tela-espelha-api`
- **Personas:** cida, kenji, patricia, marcos, joana, tania, helena. Ativo em
  marcos, joana, tania e helena.
- **Como está:** cada tela esconde à mão o que o cargo não pode. O menu da Tânia
  mostrou Estoque e Avaliações, e o Emissor mostrou o formulário que a api nega
  (tania-r7v-20, tania-r8v-28). O gerente do Marcos viu botões que dão 403. O
  console da Helena teve 11 pontos do mesmo tipo.
- **Sugestão:** gere do backend o mapa de permissões (rota, item do menu e
  endpoint para a chave de `exigirPermissao`), como o `gen:contracts`. Na loja e
  no console, uma guarda de rota e um hook leem esse mapa. Sem a permissão, a
  tela mostra um componente Sem permissão único. Um teste por cargo monta cada
  tela e falha se um botão visível chama endpoint negado. A api segue negando
  com 403.
- **Abordagem:** determinístico. A permissão é uma tabela fixa. Gerar o mapa tira
  a cópia manual do front.
- **Ganho:** menu e botões batem com a api em todo cargo. Cada cargo novo deixa
  de gerar rodadas de achados.
- **Perguntas:** 25, 13, 38, 21, 35.
- **Decisão do dono:** nenhuma.

### 6. O front calcula troco, saldo e selo de pagamento em várias cópias

- **Chave:** `pagamento-calculado-na-api`
- **Personas:** cida, patricia, marcos, diego. Ativo em patricia, marcos e diego.
- **Como está:** o saldo e o selo de pagamento ficam no front, em 2 cópias. A
  conta do troco está em 5 lugares: 2 no front, 2 na api e 1 no gatilho do aviso
  ao motoboy. Os selos da Patrícia erraram em 4 rodadas.
- **Sugestão:** calcule o dinheiro do pedido uma vez, numa função SQL. A api
  devolve `situacao_pagamento`, `falta_receber`, `troco_centavos` e
  `dinheiro_com_motoboy_centavos` no DTO do pedido e da corrida. O front só
  formata. Apague `seloDoPix` e as cópias do troco.
- **Abordagem:** determinístico. É aritmética de centavos.
- **Ganho:** o mesmo valor no caixa, no link do motoboy e nas telas.
- **Perguntas:** 25, 20, 29, 38, 7.
- **Decisão do dono:** nenhuma.

### 7. O acerto do motoboy depende do período e perde entrega

- **Chave:** `acerto-motoboy`
- **Personas:** cida, kenji, tania. Ativo nas 3.
- **Como está:** o acerto soma as entregas de um período. A entrega concluída
  depois do acerto pago não entra em nenhum acerto, e o motoboy perde R$ 5,00
  (cida-r7v-05). A tela mostra "Pago" num período com entrega sem pagamento. Esta
  loja e Todas as lojas mostram valores diferentes.
- **Sugestão:** trate o acerto como saldo. O sistema grava um lançamento quando
  o pedido vira entregue, com a data real. O acerto pago marca os lançamentos que
  cobriu (`acerto_id`). A pagar é a soma dos lançamentos sem acerto. O período
  serve só para consulta. Esta loja é a consulta de Todas as lojas com filtro de
  loja.
- **Abordagem:** determinístico. Saldo é soma. Nenhuma entrega fica de fora.
- **Ganho:** o motoboy recebe toda entrega. O dono paga sem escolher datas.
- **Perguntas:** 26, 20, 25, 38, 1.
- **Decisão do dono:** o acerto deixa de pedir período para pagar?

### 8. O pedido entregue fica sem forma de pagamento

- **Chave:** `forma-pagamento`
- **Personas:** patricia, marcos, diego. Ativo nas 3.
- **Como está:** o pedido entregue sem forma sai do Total recebido e aparece no
  fechamento como "Sem forma de pagamento informada". Os rótulos das formas estão
  em 6 cópias, e o caixa ainda diz "Crédito" (marcos-r12-007).
- **Sugestão:** peça a forma num toque ao marcar Entregue (Dinheiro, Pix, Cartão,
  Fiado), já marcada com a forma que o cliente disse no WhatsApp. Use uma tabela
  única de rótulos em todas as telas.
- **Abordagem:** tela. O dado já existe. Falta pedir no momento certo.
- **Ganho:** caixa fechado sem pedido solto. Um rótulo só por forma.
- **Perguntas:** 1, 3, 11, 13, 15.
- **Decisão do dono:** a forma de pagamento passa a ser obrigatória no Entregue?

### 9. O endereço grava o bairro dentro da rua

- **Chave:** `endereco-bairro-repetido`
- **Personas:** cida, joana. Ativo nas 2.
- **Como está:** `efetivarEndereco` (atendente, `efeitos.ts`) acha o bairro no
  texto, grava o bairro na coluna própria e deixa o logradouro com o texto
  inteiro. 5 lugares tiram a repetição depois: `api/shared/endereco/resumo.ts`,
  `pedidos/endereco_resumo.ts` no front, `linhaLocal` do
  `DetalhePedidoDialog.tsx`, `tools/ferramentas.ts` e a migration 0164.
- **Sugestão:** corrija na origem. O atendente e o geocodificador gravam o
  logradouro sem o bairro. Uma migration limpa os endereços antigos. Depois,
  apague as 5 cópias.
- **Abordagem:** determinístico. É limpeza de texto com regra conhecida.
- **Ganho:** endereço certo no aviso ao motoboy e nas telas. 5 regras a menos.
- **Perguntas:** 20, 21, 25, 29, 2.
- **Decisão do dono:** nenhuma.

### 10. O cliente sem nome aparece como "Cliente sem nome" em 10 telas

- **Chave:** `cliente-sem-nome`
- **Personas:** cida, joana. Ativo nas 2.
- **Como está:** o zap grava o nome do perfil do WhatsApp só no cliente novo. O
  cliente antigo continua sem nome. O front escreve o mesmo texto em 10 arquivos.
- **Sugestão:** o zap preenche o nome do perfil também no cliente que já existe,
  quando o nome está vazio. Ele nunca sobrescreve o nome digitado pela loja. A
  api devolve um rótulo único: o nome, ou "Cliente sem nome · final 1234".
- **Abordagem:** reusar dado. O nome do perfil já chega no webhook.
- **Ganho:** menos clientes sem nome e um rótulo só.
- **Perguntas:** 21, 25, 2, 24, 31.
- **Decisão do dono:** nenhuma.

### 11. A entrega fora da área sai com taxa zero para a loja e para o motoboy

- **Chave:** `fora-da-area`
- **Personas:** cida, kenji, patricia, joana, diego. Ativo em patricia e diego.
- **Como está:** o dono confirma "Sair mesmo assim" no pedido sem zona. A entrega
  conta R$ 0,00 no acerto, e o link do motoboy manda falar com a loja
  (diego-r7v-24).
- **Sugestão:** o sistema sugere a zona mais próxima e a taxa dela. No "Sair
  mesmo assim", o dono confirma o valor do motoboy, já preenchido. O pedido
  grava os dois valores, e o link e o acerto mostram esse valor.
- **Abordagem:** determinístico. A distância até as zonas já é calculada.
- **Ganho:** a loja não perde a taxa, e o acerto fica certo sem conversa por fora.
- **Perguntas:** 15, 2, 3, 20, 21.
- **Decisão do dono:** o valor padrão do motoboy é o da zona mais próxima ou o
  maior valor das zonas?

### 12. O aviso de corrida ao motoboy é montado no banco e ignora o fiado

- **Chave:** `aviso-corrida-motoboy`
- **Personas:** cida, kenji, diego. Ativo em diego.
- **Como está:** o gatilho da migration 0164 monta o texto em PL/pgSQL. O mesmo
  texto mudou em 4 migrations. O gatilho não olha `fiado_em` e manda "cobrar" no
  pedido fiado.
- **Sugestão:** trate o fiado no aviso igual ao link (`link_motoboy.ts`). O
  `despachar()` só enfileira a corrida. O zap monta o texto na hora do envio, com
  a regra do link num lugar só. Fiado ou cancelamento depois do despacho manda
  um aviso curto, se a janela de 24h estiver aberta.
- **Abordagem:** determinístico. O texto vem de dados do pedido.
- **Ganho:** o motoboy não cobra pedido fiado. Mudar o texto deixa de exigir
  migration.
- **Perguntas:** 1, 12, 15, 20, 21.
- **Decisão do dono:** nenhuma.

### 13. A mudança de cargo só aparece no clique seguinte

- **Chave:** `equipe-acesso-tempo-real`
- **Personas:** cida, patricia, marcos. Ativo em marcos.
- **Como está:** o menu e o aviso de acesso mudam no clique seguinte, depois de
  3 remendos no front. Um deles reconsulta a grade a cada troca de rota.
- **Sugestão:** emita um evento `acesso.alterado` pelo SSE que já existe quando
  o dono muda o cargo ou tira o acesso. O front invalida a grade só nesse
  evento. Apague a reconsulta por rota.
- **Abordagem:** determinístico. É um evento de dado.
- **Ganho:** mudança na hora e menos consultas.
- **Perguntas:** 12, 20, 31, 38.
- **Decisão do dono:** nenhuma.

### 14. O nome do template de campanha é montado no front

- **Chave:** `campanhas-templates`
- **Personas:** patricia.
- **Como está:** `campanhas/templates.ts` põe o acento de volta com um dicionário
  e filtra pelo prefixo "camp.". A tela não mostra o custo do template.
- **Sugestão:** dê ao template um campo de nome legível e a categoria da Meta
  (MARKETING ou UTILITY). Filtre pela categoria e mostre o custo estimado:
  destinatários vezes o preço do template.
- **Abordagem:** determinístico. Nome e categoria são dados do template.
- **Ganho:** nome certo sempre, e o dono sabe o custo antes de enviar.
- **Perguntas:** 20, 7, 25, 30.
- **Decisão do dono:** nenhuma.

### 15. O atendente não entende a data da encomenda por extenso

- **Chave:** `encomenda-sinal`
- **Personas:** patricia.
- **Como está:** `lerQuando` lê só dd/mm, hoje, amanhã e depois de amanhã.
  "sábado às 15h" cai em "Não entendi a data". A regra de antecedência está em 2
  cópias.
- **Sugestão:** amplie `lerQuando` com dia da semana e mês por extenso. Se não
  casar, chame a LLM com saída estruturada (data e hora ISO) e confirme com o
  cliente. Mova a antecedência para `packages/shared`.
- **Abordagem:** determinístico e LLM. A regra cobre o comum. A LLM cobre o
  resto, e o cliente confirma a data antes do pedido.
- **Ganho:** menos conversas no humano e uma regra de prazo só.
- **Perguntas:** 4, 2, 7, 14, 16.
- **Decisão do dono:** nenhuma.

### 16. O filtro do Conhecimento tem 2 cópias

- **Chave:** `atendente-conhecimento`
- **Personas:** patricia.
- **Como está:** o validador de dado vivo existe no atendente e na api. O
  documento escrito pela dona nasce como rascunho e pede aprovação.
- **Sugestão:** mova o validador para `@whaviso/shared`, com um teste de frases
  reais (preço, prazo, sinal). O documento da dona nasce aprovado. O rascunho
  fica só para o que a IA sugere.
- **Abordagem:** determinístico. É uma regra de texto fixa.
- **Ganho:** publicar em 1 passo e uma regra só de conteúdo.
- **Perguntas:** 25, 1, 21, 37.
- **Decisão do dono:** o documento escrito pela dona nasce aprovado?

## Parte 2: cortes de passos

### 17. Abrir o caixa não traz o que entrou com ele fechado

- **Chave:** `caixa-abertura`
- **Personas:** cida, kenji, patricia, marcos, joana. Ativo nas 5.
- **Como está:** o saldo inicial começa vazio, e a Joana digita o troco todo dia.
  O pedido entregue antes da abertura aparece num aviso, e quem abre toca em
  Incluir no caixa. A comanda do salão não fecha com o caixa fechado.
- **Sugestão:** abra o caixa com o troco do último fechamento como saldo
  inicial. O caixa novo já traz os pedidos entregues e as comandas desde o último
  fechamento, com a opção de tirar um. Ele mostra também o que ficou do turno
  anterior. A comanda fecha mesmo sem caixa e entra no
  próximo caixa.
- **Abordagem:** determinístico. Todos os dados já estão no banco.
- **Ganho:** nenhuma venda fora do caixa e menos digitação na abertura.
- **Perguntas:** 15, 1, 3, 2, 13.
- **Decisão do dono:** o pedido entregue com o caixa fechado entra sozinho no
  próximo caixa?

### 18. Quem entra sem acesso recebe uma frase que não diz o que fazer

- **Chave:** `primeiro-acesso`
- **Personas:** cida, kenji, patricia, diego, helena. Ativo nas 5.
- **Como está:** a conta nova vê "Acesso não permitido. Se você deveria ter
  acesso, entre em contato com o suporte." A operadora só descobre o pedido se
  abrir a tela de pendentes. A tela Logins mistura tentativas e acessos. A conta
  aprovada e sem loja cai em /pedidos com "Nenhuma loja definida".
- **Sugestão:** use uma frase só: "Recebemos o seu pedido de acesso. Você recebe
  um e-mail quando a conta for liberada. Se você trabalha numa loja, peça o
  convite ao dono. O motoboy usa o link que a loja manda." A api grava a origem
  como tipo próprio. A operadora vê as tentativas numa aba própria e recebe um
  e-mail. O dono recebe outro na aprovação. A conta sem loja cai em
  /lojas?novo=1.
- **Abordagem:** determinístico. São estados fixos da conta e e-mails pelo
  `emails_outbox`.
- **Ganho:** ninguém fica sem saber o próximo passo. A operadora aprova no dia.
- **Perguntas:** 14, 1, 12, 33, 5.
- **Decisão do dono:** o texto da tela de acesso pendente é este? O motoboy
  continua sem painel?

### 19. O dono copia o link do convite e manda por fora

- **Chave:** `convite-equipe`
- **Personas:** cida, kenji, patricia, marcos, joana, tania, helena. Ativo em
  cida, kenji, patricia e helena.
- **Como está:** a loja gera um link, e o dono manda à pessoa por WhatsApp ou
  outro meio. O console tem outro fluxo de convite. A entrada pelo Google já
  funciona para quem recebeu o link (marcos, joana e tania).
- **Sugestão:** use um convite só, por e-mail, na loja e no console. O sistema
  grava o convite pendente pelo e-mail e envia o link pelo `emails_outbox`. No
  primeiro login com o Google, o convite vira acesso. Copiar link fica como
  segunda opção.
- **Abordagem:** determinístico. O e-mail é o identificador do login.
- **Ganho:** menos 1 passo por convite, e o link chega a quem foi convidado.
- **Perguntas:** 1, 12, 2, 13, 15.
- **Decisão do dono:** o convite vai por e-mail com o link?

### 20. Gravar a semana de horários pede um Salvar por período

- **Chave:** `horarios-gravar-semana`
- **Personas:** cida, kenji, patricia, marcos. Ativo nas 4.
- **Como está:** cada período tem o próprio Salvar e o próprio status. O dono
  repete o mesmo horário dia por dia. A sobreposição só aparece no erro da api.
- **Sugestão:** um botão Salvar na aba, como em Perfil e Entrega. O dono marca
  vários dias de uma vez ou usa "Copiar para os outros dias". A tela confere a
  sobreposição antes de enviar, e a api fica como guarda. O dia novo sugere o
  horário dos outros dias.
- **Abordagem:** tela. A regra da api já existe.
- **Ganho:** uma gravação para a semana toda.
- **Perguntas:** 1, 3, 13, 25, 26.
- **Decisão do dono:** a loja nova vem com segunda a sábado já preenchidos?

### 21. O pedido manual pede de novo o que o cliente já deu

- **Chave:** `pedido-manual`
- **Personas:** cida, kenji, patricia, marcos. Ativo nas 4.
- **Como está:** o Novo pedido abre o endereço em "Informar outro endereço",
  mesmo com endereço salvo. A forma de pagamento começa vazia.
- **Sugestão:** ao achar o cliente pelo telefone ou pelo nome, preencha o nome e
  o último endereço, e sugira a última forma de pagamento.
- **Abordagem:** reusar dado. Tudo já está no cadastro do cliente.
- **Ganho:** menos digitação por pedido por telefone.
- **Perguntas:** 2, 1, 3.
- **Decisão do dono:** nenhuma.

### 22. A faixa de primeiros passos leva a abas erradas e não acompanha o cargo

- **Chave:** `primeiros-passos`
- **Personas:** cida, kenji, patricia, marcos. Ativo nas 4.
- **Como está:** os destinos das etapas foram corrigidos um a um (cida-r9-006,
  cida-r10-002, cida-r12-001). A faixa espera uma reconsulta para marcar o passo.
  O gerente vê etapas que só o dono faz.
- **Sugestão:** crie uma tabela única de etapas no backend: destino (rota e aba),
  cargo e regra de feito lida do banco. A faixa mostra só as etapas do cargo e
  some quando as obrigatórias terminam. Um teste abre cada link e confere a aba.
- **Abordagem:** determinístico. As etapas são uma lista fixa.
- **Ganho:** nenhum link errado, e a faixa marca o passo na hora.
- **Perguntas:** 21, 25, 1, 14, 38.
- **Decisão do dono:** nenhuma.

### 23. O endereço da loja não se preenche pelo CEP

- **Chave:** `endereco-por-cep`
- **Personas:** cida, kenji, patricia. Ativo nas 3.
- **Como está:** o campo CEP existe em `EditorEndereco.tsx`, mas não preenche
  nada. O dono digita rua, bairro, cidade e UF.
- **Sugestão:** ao sair do CEP com 8 dígitos, consulte ViaCEP ou BrasilAPI e
  preencha rua, bairro, cidade e UF. Se a consulta falhar, os campos seguem
  livres. O atendente usa o mesmo serviço quando o cliente manda o CEP.
- **Abordagem:** determinístico. É uma consulta a um serviço público.
- **Ganho:** o dono digita só o CEP e o número.
- **Perguntas:** 2, 19, 3, 1.
- **Decisão do dono:** nenhuma.

### 24. A chave Pix pede o tipo antes do texto

- **Chave:** `chave-pix`
- **Personas:** cida, kenji, patricia. Ativo nas 3.
- **Como está:** a dona escolhe o tipo da chave antes de digitar
  (`PixConfig.tsx`). Tipo errado gera erro.
- **Sugestão:** detecte o tipo pelo texto: @ é e-mail, UUID é aleatória, 14
  dígitos é CNPJ, +55 ou 13 dígitos é celular. Pergunte só quando forem 11
  dígitos (CPF ou celular).
- **Abordagem:** determinístico. O formato de cada tipo é fixo.
- **Ganho:** um campo e um erro a menos.
- **Perguntas:** 2, 4, 5.
- **Decisão do dono:** nenhuma.

### 25. Atribuir o motoboy e mandar sair são 2 toques

- **Chave:** `despacho-atribuir-e-sair`
- **Personas:** cida, kenji, joana. Ativo nas 3.
- **Como está:** o dono escolhe o motoboy no seletor, toca Atribuir e depois
  Saiu. Cida e Joana têm um motoboy só.
- **Sugestão:** escolher o motoboy no seletor já atribui. Com um só motoboy ativo
  e livre, ele vem escolhido, e "Saiu com <motoboy>" fica a um toque.
- **Abordagem:** tela. Os dados de motoboy livre já existem.
- **Ganho:** menos 1 toque por entrega.
- **Perguntas:** 1, 11, 3.
- **Decisão do dono:** nenhuma.

### 26. A loja ativa aparece só num aviso com tempo

- **Chave:** `loja-sempre-visivel`
- **Personas:** cida, kenji, tania. Ativo nas 3.
- **Como está:** trocar de loja mostra "Esta aba agora mostra ..." por 30 s. O
  aviso levou 4 rodadas, com tempos de 2,5 s, 8 s e 30 s. Algumas telas não têm a
  loja no título.
- **Sugestão:** mostre a loja ativa no cabeçalho, com nome, sigla e cor fixos, e
  no título de toda tela por loja, a partir de `rotas.ts`. Tire o aviso com
  tempo. Avise só quando outra aba mostra outra loja (BroadcastChannel).
- **Abordagem:** tela.
- **Ganho:** menos 1 toque por troca e menos estado no TenantProvider.
- **Perguntas:** 26, 38, 21, 25, 29.
- **Decisão do dono:** nenhuma.

### 27. O grupo de opções tem 2 controles para "obrigatório"

- **Chave:** `cardapio-grupos`
- **Personas:** cida, kenji, patricia. Ativo nas 3.
- **Como está:** o grupo tem o campo Mínimo e a caixa "Escolha obrigatória". A
  caixa "Categoria inteira" não desmarca. O adicional cadastrado como item fica
  duplicado.
- **Sugestão:** use um controle só: "Obrigatória" liga o mínimo 1. Esconda o
  Mínimo em "Mais opções". Deixe a caixa de categoria desmarcar. Avise quando o
  nome do item novo casa com uma opção da loja.
- **Abordagem:** tela, com uma regra de comparação de nome.
- **Ganho:** um campo a menos e menos cadastro duplicado.
- **Perguntas:** 13, 26, 2, 5, 7.
- **Decisão do dono:** nenhuma.

### 28. Cada campo de dinheiro trata o valor do seu jeito

- **Chave:** `campo-dinheiro`
- **Personas:** cida, kenji, patricia, marcos. Ativo em patricia e marcos.
- **Como está:** o campo da zona perde o primeiro clique em Salvar e confirma
  valor alto num diálogo próprio. Os outros campos de dinheiro já funcionam, mas
  cada um tem o próprio código.
- **Sugestão:** use um `MoneyInput` único. Ele seleciona o valor no foco e fica
  vazio quando apagado. Ele não perde o primeiro clique. O valor alto pede um
  aviso inline e um segundo Salvar. Zona, item, contas e caixa usam esse
  componente.
- **Abordagem:** tela.
- **Ganho:** um clique a menos e um comportamento só para dinheiro.
- **Perguntas:** 25, 38, 13, 5.
- **Decisão do dono:** nenhuma.

### 29. Ação que se desfaz pede confirmação

- **Chave:** `confirmacao-acao-reversivel`
- **Personas:** patricia, marcos. Ativo nas 2.
- **Como está:** desativar motoboy e desativar exceção de horário pedem
  confirmação, mas Reativar desfaz a ação.
- **Sugestão:** desative na hora e mostre "Desfazer" por alguns segundos.
- **Abordagem:** tela.
- **Ganho:** um clique a menos em ação reversível.
- **Perguntas:** 37, 5.
- **Decisão do dono:** a ação reversível troca a confirmação pelo Desfazer?

### 30. A conta a pagar exige credor cadastrado

- **Chave:** `contas-pagar-credor-opcional`
- **Personas:** patricia, marcos. Ativo nas 2.
- **Como está:** a conta exige fornecedor ou pessoa, até para o aluguel. A conta
  recorrente nasce dentro da leitura da lista, em lógica duplicada.
- **Sugestão:** deixe o credor opcional, com um campo "Para quem" livre. Gere a
  recorrência num lugar só, num job diário ou ao pagar a anterior.
- **Abordagem:** determinístico.
- **Ganho:** um cadastro a menos e uma regra de recorrência só.
- **Perguntas:** 20, 1, 3, 25.
- **Decisão do dono:** o credor fica opcional?

### 31. O item desligado não volta sozinho no dia seguinte

- **Chave:** `cardapio-acabou-hoje`
- **Personas:** marcos, joana. Ativo nas 2.
- **Como está:** desligar um item é 1 toque. Para religar, a equipe precisa
  lembrar no dia seguinte.
- **Sugestão:** ao desligar, ofereça "Acabou hoje": o item volta sozinho na
  abertura do dia seguinte. Mantenha "Desligar até eu religar" como segunda
  opção.
- **Abordagem:** determinístico. A abertura do dia já é conhecida.
- **Ganho:** nenhum item esquecido desligado.
- **Perguntas:** 15, 1, 3, 11.
- **Decisão do dono:** "Acabou hoje" é a opção padrão ao desligar?

### 32. A atendente leva 5 toques para ver as taxas de entrega

- **Chave:** `zonas-taxas-leitura-equipe`
- **Personas:** joana.
- **Como está:** a Joana toca Mais, Configuração, Lojas, o cartão e Ver zonas e
  taxas.
- **Sugestão:** mostre a lista de bairros e taxas no Novo pedido, num link "Ver
  taxas" ao lado da taxa de entrega, e no aviso Fora da área.
- **Abordagem:** tela.
- **Ganho:** menos 4 toques no meio do atendimento.
- **Perguntas:** 1, 14, 11, 38.
- **Decisão do dono:** nenhuma.

### 33. Pagar conta com dinheiro do caixa pede um lançamento à parte

- **Chave:** `conta-paga-sem-caixa`
- **Personas:** tania.
- **Como está:** marcar a conta como paga não mexe no caixa. 3 avisos repetem
  isso.
- **Sugestão:** no diálogo, ofereça "Paguei com dinheiro do caixa aberto".
  Marcado, o sistema registra a sangria com o nome da conta.
- **Abordagem:** determinístico.
- **Ganho:** menos 1 lançamento por conta paga em dinheiro e 3 avisos a menos.
- **Perguntas:** 1, 15, 6.
- **Decisão do dono:** nenhuma.

### 34. Os dados fiscais pedem edição item por item

- **Chave:** `fiscal-nfce`
- **Personas:** patricia.
- **Como está:** cada item pede NCM e mostra CSOSN, CST e CFOP.
- **Sugestão:** ponha "Aplicar a todos" para CFOP, CSOSN e NCM e sugira o NCM pela
  categoria. Mostre só o NCM por item. Deixe o resto em "Avançado".
- **Abordagem:** determinístico, com uma tabela de NCM por categoria.
- **Ganho:** de 6 edições para 1.
- **Perguntas:** 3, 7, 1.
- **Decisão do dono:** nenhuma.

### 35. O pedido LGPD pede conta e loja além do telefone

- **Chave:** `lgpd-anonimizar`
- **Personas:** helena.
- **Como está:** a tela pede Conta, Loja, Telefone e Motivo. O hash do telefone é
  o mesmo em todas as lojas. O rótulo da conta mudou em 3 rodadas.
- **Sugestão:** peça só o telefone e o motivo. A api lista as lojas onde o hash
  existe, e a admin confirma em todas ou nas escolhidas. Apague a lista Conta e
  `rotulosContas()`.
- **Abordagem:** reusar dado. O hash já identifica o titular.
- **Ganho:** menos 2 campos, e um pedido do titular cobre todas as lojas.
- **Perguntas:** 14, 26, 38, 2, 1.
- **Decisão do dono:** o pedido do titular anonimiza em todas as lojas de uma
  vez?

### 36. A admin precisa abrir o painel para saber de um problema

- **Chave:** `painel-alerta-plataforma`
- **Personas:** helena.
- **Como está:** o painel mostra os cartões de atenção, com cache de 60 s.
  "Lojas ativas" mudou de definição 2 vezes e está em 2 consultas.
- **Sugestão:** mande um e-mail diário à equipe com os cartões que não estão em
  zero. Número pausado pela Meta avisa na hora. Crie uma função SQL
  `lojas_ativas` usada pelo painel e por Usuários.
- **Abordagem:** determinístico.
- **Ganho:** sem visita diária ao painel e uma definição de loja ativa.
- **Perguntas:** 12, 15, 25, 29, 32.
- **Decisão do dono:** a equipe recebe o e-mail diário?

### 37. A importação do cardápio grava item por item, sem transação

- **Chave:** `cardapio-importacao`
- **Personas:** patricia.
- **Como está:** a importação por texto cria categorias e itens com POSTs em
  sequência. Uma falha deixa o cardápio pela metade. A foto usa a IA sem mostrar
  o custo.
- **Sugestão:** crie `POST /cardapio/importacao/aplicar`, numa transação. A
  importação por texto reconhece "P/M/G" e cria o grupo Tamanho. Na foto, mostre
  o custo antes de rodar.
- **Abordagem:** determinístico no texto. LLM só na foto, com o custo à vista.
- **Ganho:** cardápio pronto num passo e sem estado parcial.
- **Perguntas:** 4, 25, 31, 1, 16.
- **Decisão do dono:** nenhuma.

## Parte 3: manutenção

### 38. Cada diálogo trata Esc, Fechar e descarte por conta própria

- **Chave:** `dialogo-base`
- **Personas:** cida, kenji, patricia, marcos. Ativo em cida e kenji.
- **Como está:** Nova loja, Novo motoboy, Mover e o aviso de exceção tiveram o
  mesmo tipo de defeito em rodadas diferentes. Cada um foi corrigido à parte.
- **Sugestão:** crie um componente de diálogo base com a confirmação de descarte,
  o botão Fechar e o portal no body. Todo formulário usa esse componente.
- **Abordagem:** tela.
- **Ganho:** um defeito corrigido uma vez só.
- **Perguntas:** 21, 25, 13, 29, 38.
- **Decisão do dono:** nenhuma.

### 39. O mapa do fluxo do atendente consome rodadas de layout

- **Chave:** `mapa-fluxo-atendente`
- **Personas:** marcos.
- **Como está:** o mapa usa `@xyflow/react`, e `EditorFluxo.tsx` tem 399 linhas.
  O layout do mapa levou 5 rodadas.
- **Sugestão:** deixe a lista de etapas como a tela principal. Mostre o mapa só
  como leitura, ou tire o mapa se ninguém editar por ele.
- **Abordagem:** tela.
- **Ganho:** menos código e nenhuma rodada nova de layout.
- **Perguntas:** 14, 38, 7, 9, 26.
- **Decisão do dono:** o mapa fica só leitura ou sai?

### 40. Texto sem acento volta nas mensagens da api

- **Chave:** `texto-sem-acento`
- **Personas:** cida, patricia. Ativo em patricia.
- **Como está:** os textos sem acento foram corrigidos tela por tela ("Mes",
  "Entrada invalida: id"). O teste `acentos_telas.test.ts` varre só as telas.
- **Sugestão:** ponha "mes" e "invalida" na lista do teste e rode a mesma
  varredura nas mensagens da api e do zap.
- **Abordagem:** determinístico. É uma lista de palavras.
- **Ganho:** o defeito não volta.
- **Perguntas:** 7, 38.
- **Decisão do dono:** nenhuma.

### 41. Pontos que só o laboratório produz

- **Chave:** `limite-do-laboratorio`
- **Personas:** kenji, patricia. Ativo nas 2.
- **Como está:** 5 pontos da trilha são limites do navegador do laboratório, não
  defeitos que a persona real vê.
- **Sugestão:** tire os pontos da trilha do produto e registre o caso na
  documentação do navegador do laboratório.
- **Abordagem:** remover.
- **Ganho:** trilha só com o que o usuário vê.
- **Perguntas:** 24, 38.
- **Decisão do dono:** nenhuma.

## Decisões de produto pendentes

O dono decide estes pontos antes da implementação do tema:

1. O sinal devolvido no cancelamento vira uma linha "a devolver" no caixa? (tema 1)
2. O pedido em problema conta como dívida de fiado? (tema 2)
3. A loja sem chave de IA fica só com o casador de texto? (tema 3)
4. A taxa de entrega entra no faturamento ou numa linha à parte? (tema 4)
5. O acerto do motoboy deixa de pedir período para pagar? (tema 7)
6. A forma de pagamento passa a ser obrigatória no Entregue? (tema 8)
7. O valor padrão do motoboy fora da área é o da zona mais próxima ou o maior? (tema 11)
8. O documento do Conhecimento escrito pela dona nasce aprovado? (tema 16)
9. O pedido entregue com o caixa fechado entra sozinho no próximo caixa? (tema 17)
10. Qual o texto da tela de acesso pendente? O motoboy continua sem painel? (tema 18)
11. O convite da equipe vai por e-mail com o link? (tema 19)
12. A loja nova vem com o horário de segunda a sábado preenchido? (tema 20)
13. A ação reversível troca a confirmação pelo Desfazer? (tema 29)
14. O credor da conta a pagar fica opcional? (tema 30)
15. "Acabou hoje" é a opção padrão ao desligar um item? (tema 31)
16. O pedido LGPD anonimiza o titular em todas as lojas de uma vez? (tema 35)
17. A equipe da plataforma recebe o e-mail diário de alertas? (tema 36)
18. O mapa do fluxo do atendente fica só leitura ou sai? (tema 39)

## Contagem

A contagem vale para os 653 pontos das trilhas em 21/12/2026. 7 pontos ainda
não têm revisão.

| Tipo | Pontos |
| --- | --- |
| ok | 410 |
| simplificar | 164 |
| corrigir | 64 |
| remover | 8 |
| sem revisão | 7 |

| Persona | simplificar | corrigir | remover | ok | sem revisão |
| --- | --- | --- | --- | --- | --- |
| cida | 27 | 10 | 0 | 116 | 3 |
| kenji | 27 | 4 | 2 | 90 | 2 |
| patricia | 39 | 15 | 3 | 101 | 2 |
| marcos | 24 | 14 | 0 | 22 | 0 |
| joana | 13 | 9 | 0 | 18 | 0 |
| tania | 8 | 4 | 0 | 20 | 0 |
| diego | 8 | 7 | 0 | 12 | 0 |
| helena | 18 | 1 | 3 | 31 | 0 |

A unificação juntou 69 chaves em 40 temas e criou 1 tema novo
(`texto-sem-acento`). Ela apagou 23 chaves de temas sem trabalho, só com pontos
`ok` ou com um ponto isolado. 25 pontos `ok` mudaram de tipo porque o tema também
se aplica a eles.
