# Plano: integração com iFood, 99Food, Keeta, Rappi e aiqfome

> Pesquisa e plano, sem código. Fontes consultadas em 25/12/2026.
> Objetivo do dono: o restaurante não precisar abrir o app de nenhuma plataforma. Pedido, status,
> cancelamento e mensagens do cliente dentro do Whaviso, com a comanda impressa pelo Whaviso. O que não
> tiver integração é lançado à mão.

## 1. Resposta curta

1. **Ler e responder o chat do cliente por API: não encontramos em nenhuma das cinco plataformas nem no
   padrão Open Delivery.** O grau de certeza varia por plataforma (seção 3.2).
2. **O iFood tem uma saída oficial:** um widget incorporável que inclui o chat entre loja e cliente. O
   restaurante lê e responde sem sair da tela do Whaviso, mas as mensagens continuam no iFood: não entram no
   nosso banco, na nossa busca nem no nosso robô.
3. **Pedido, status e cancelamento são viáveis por API** em iFood, 99Food e Keeta. Na Rappi, a loja só recusa
   antes de aceitar. Na aiqfome, a ação de cancelar pela API ficou sem confirmação.
4. **Endereço existe na API**, com restrição: Keeta manda parte cifrada e só libera em entrega própria ou
   terceirizada; 99Food pode mascarar dados na entrega feita por ela; Rappi só manda em pedido `marketplace`
   ou sob solicitação.
5. **O caminho crítico não é código, é cadastro.** O iFood exige CNPJ com CNAE de tecnologia e homologação.
6. **O código atual do iFood não pode ser ligado como está** (seção 2.2): ele não aceita o pedido no iFood,
   descarta cancelamentos e pode mostrar como "a receber" um pedido já pago.

**Suposição:** "iFome" foi entendido como **aiqfome**. Confirmar com o dono.

### Como ler o grau de evidência

| Marca | Significado |
|---|---|
| **Existe** | Está na documentação oficial consultada |
| **Não existe** | Lemos a especificação ou o índice completo da documentação e a função não está lá |
| **Não encontrado** | Procuramos, não achamos, mas não lemos a documentação inteira |
| **Sem confirmação** | Há indício, mas falta ver a referência oficial |

**Limite importante da pesquisa:** `developer.ifood.com.br` e `developer.aiqfome.com` recusaram a leitura
automática (HTTP 403) e isso não foi contornado. O que está escrito sobre eles veio dos trechos dessas mesmas
páginas oficiais indexados por busca. Antes de codar, alguém precisa abrir os links e conferir os campos.
99Food, Keeta e Open Delivery foram lidos na fonte. Rappi foi lida na fonte, com páginas truncadas.

## 2. O que existe hoje no Whaviso

### 2.1 Pronto e reaproveitável

- Interface `ClienteCanal` com `buscarPedidos` e `confirmar` (`packages/shared/src/clientes/canais.ts`).
- Implementação do iFood com OAuth, polling, leitura do pedido, disjuntor e `fetchSeguro`
  (`canais_ifood.ts`), testada só com HTTP simulado e desligada por falta de `API_CANAL_IFOOD_CLIENT_ID/SECRET`.
- `canais_loja` (credencial cifrada com `CANAIS_MASTER_KEY`) e `canal_pedidos` (idempotência), migration 0050.
- Padrão de outbox maduro em `envios` e no módulo `enviar` do `zap`: claim com `SKIP LOCKED`, nova tentativa, órfãos.
- Trigger de status em `pedidos` (0150), que cobre todos os caminhos de mudança: tela, lote e despacho.
- Roteirização, comanda e aviso ao motoboy leem o endereço por `pedidos.endereco_id`.

### 2.2 O que precisa mudar antes de ligar

| # | Achado no código | Efeito em produção |
|---|---|---|
| 1 | `confirmar()` faz só o *acknowledgment* do evento. Não chama a confirmação do pedido | O pedido aparece no Whaviso, mas não é aceito no iFood. O iFood pede confirmação em [até 8 minutos](https://developer.ifood.com.br/en-US/docs/food/guides/modules/order/homologation) |
| 2 | O polling só roda quando alguém clica em sincronizar | O iFood pede consulta a cada [30 segundos](https://developer.ifood.com.br/pt-BR/docs/guides/modules/events/polling-overview/), que também mantém a loja aberta |
| 3 | Todo evento diferente de `PLC` recebe acknowledgment e é descartado | Cancelamento e disputa do cliente somem sem aviso |
| 4 | O total é recalculado como itens + taxa; opções, cupom, taxa de serviço e forma de pagamento não são lidos | Comanda e caixa podem divergir do valor real |
| 5 | O banco exige `total = subtotal + taxa_entrega` (`pedidos_total_confere`) | Pedido com desconto ou taxa de serviço não cabe no modelo |
| 6 | Pedido importado entra sem `forma_pagamento`; `dinheiro_do_pedido` devolve `a_receber` | O motoboy pode cobrar de novo quem já pagou no app |
| 7 | A credencial da loja é só o `merchantId`, sem prova de posse | Se o app tiver permissão naquela loja, outra conta que digite o mesmo id poderia receber os pedidos dela. **Falha de isolamento a fechar antes de ligar** |
| 8 | `PedidoExterno` proíbe dados pessoais e o iFood nem preenche `local_entrega` | Sem endereço, sem zona, sem agrupamento de entrega |
| 9 | `conversas` exige `cliente_id` e `numero_whatsapp_id`; `enderecos` exige `cliente_id` | O modelo atual não aceita conversa nem endereço de plataforma |
| 10 | Item importado entra com `item_id` nulo | Não baixa estoque |
| 11 | O enum `canal_pedido` só tem `ifood` e `outro` | Faltam as demais plataformas, inclusive em `origem_pedido` |

## 3. O que cada plataforma oferece

### 3.1 Tabela plataforma x função

| Função | iFood | 99Food | Keeta | Rappi | aiqfome |
|---|---|---|---|---|---|
| Receber pedido | Existe | Existe | Existe | Existe | Existe |
| Endereço | Existe | Existe, pode vir mascarado na entrega 99 | Existe, parte cifrada | Existe, condicionado | Sem confirmação |
| Aceitar | Existe | Existe | Existe | Existe | Sem confirmação (há evento de pedido lido) |
| Pronto / saiu / entregue | Pronto e saiu existem; conclusão automática | Existe; saiu e entregue só na entrega da loja | Existe; saiu e entregue só na entrega da loja | Só pronto | Pronto como evento; saiu e entregue sem confirmação |
| Cancelar com motivo | Existe | Existe | Existe | Só recusar antes de aceitar | Sem confirmação da ação; há evento de cancelado |
| Responder disputa ou reembolso | Existe | Existe | Existe | Não encontrado | Não encontrado |
| **Ler chat por API** | **Não encontrado** | **Não existe** | **Não existe** no Open Delivery | **Não encontrado** | **Não encontrado** |
| **Responder chat por API** | **Não encontrado** | **Não existe** | **Não existe** no Open Delivery | **Não encontrado** | **Não encontrado** |
| Chat por widget oficial | **Existe** | Não encontrado | Não encontrado | Não encontrado | Não encontrado |
| Avaliações | Ler e responder | Ler e responder | Não encontrado | Não encontrado | Não encontrado |

### 3.2 Chat, a pergunta principal

| Plataforma | O que a fonte diz | Alternativa oficial |
|---|---|---|
| iFood | A [página antiga sobre chat](https://developer-deprecated.ifood.com.br/docs/acesso-ao-chat-para-parceiros-integrados) diz que não há API e manda usar o Gestor de Pedidos. O portal atual ainda lista a pergunta sobre [quando o chat será liberado na integração](https://developer.ifood.com.br/en-US/support/), mas não conseguimos ler a resposta | [Widget oficial](https://developer.ifood.com.br/en-US/docs/food/guides/solutions/widget) com chat, notificações, acompanhamento e status da loja |
| 99Food | O [índice completo da API](https://developer-food.99app.com/pt-BR/openapi) (abas Common e Food) não tem função nem webhook de chat. O [guia da loja](https://99app.com/99food/restaurantes/guias/como-ativar-sua-loja/) manda falar com o cliente pelo chat do app | Telefone virtual com localizador, que vem no pedido |
| Keeta | A [especificação Open Delivery](https://api-docs.mykeeta.com/apis/opendelivery) foi varrida inteira e não tem chat. Os guias de [pedido](https://api-docs.mykeeta.com/apis/standard/docs/orderintegrationguide) e [webhook](https://api-docs.mykeeta.com/apis/standard/docs/webhook) da API própria também não citam | Telefone do cliente, decifrado só em entrega própria ou terceirizada |
| Rappi | [Pedidos](https://dev-portal.rappi.com/en/api-reference/rests-api-orders/) e [webhooks](https://dev-portal.rappi.com/en/webhook-events/) não citam chat | Telefone, quando a Rappi o envia |
| aiqfome | Os [eventos de webhook da V2](https://aiqfomedev.discourse.group/t/v2-da-api-conta-com-webhooks/94) não incluem mensagem | Nenhuma encontrada. Perguntar à plataforma |
| Open Delivery 1.7.1 | A [especificação](https://github.com/Abrasel-Nacional/opendelivery) não tem endpoint nem evento de chat | Nenhuma |

**Limites do widget do iFood** ([fonte](https://developer.ifood.com.br/en-US/docs/food/guides/solutions/widget)):

- Roda como iframe em aplicação web, iniciado com `widgetId` e até 10 lojas por sessão.
- Precisa ser cadastrado e ter o chat habilitado no Portal do Desenvolvedor
  ([artigo do iFood](https://medium.com/ifood-developer/atalhos-de-mensagens-no-chat-do-widget-fb7932bf59c1), antigo).
- O usuário autoriza no Portal do Parceiro, **em cada dispositivo**, e precisa ter acesso a todas as lojas da sessão.
- A sessão usa cookie de terceiro. Navegador que bloqueia esse cookie perde a autorização. O refresh token vale 7 dias.
- Nossa CSP (`frame-src` em `deploy/nginx/whaviso.conf`) hoje não permite o iFood e precisará de ajuste.

**O que não faremos:** ler a tela do widget, automatizar o Gestor de Pedidos, usar endpoint interno,
extensão de navegador ou captura de notificação. Não é integração oficial e põe a conta do restaurante em risco.

### 3.3 iFood

- **Autenticação.** No [fluxo centralizado](https://developer.ifood.com.br/en-US/docs/guides/modules/authentication/centralized/),
  o app usa client credentials, a loja é localizada por id ou CNPJ e o dono aprova no Portal do Parceiro. No
  [fluxo distribuído](https://developer.ifood.com.br/en-US/docs/guides/authentication/), o app gera um código,
  o dono autoriza e o app recebe access token e refresh token. As páginas divergem sobre a duração (3 h ou 6 h):
  usar sempre `expiresIn`.
- **Eventos.** Polling a cada 30 s, com acknowledgment só depois de guardar o evento. O
  [webhook](https://developer.ifood.com.br/en-US/docs/guides/modules/events/webhook-overview) só atende app
  centralizado, com uma URL por app e assinatura `X-IFood-Signature` sobre o corpo cru.
- **Pedido.** O [detalhe](https://developer.ifood.com.br/pt-BR/docs/guides/modules/order/endpoints) traz itens,
  pagamento e endereço. Coordenadas no pedido base não foram confirmadas. O telefone real não é entregue: vem um
  [0800 com localizador temporário](https://developer.ifood.com.br/en-US/docs/getting-started/documentation/glossary).
- **Status.** Confirmar, iniciar preparo, pronto e despachar. Em entrega própria, `readyToPickup` vem
  [antes de `dispatch`](https://developer.ifood.com.br/pt-BR/docs/guides/modules/order/takeout/). O iFood conclui
  o pedido sozinho; não achamos chamada clara de "entregue" pela loja. Há divergência entre POST e PUT na documentação.
- **Cancelamento.** Buscar os motivos válidos, pedir com um deles e
  [esperar o evento](https://developer.ifood.com.br/en-US/docs/food/guides/modules/order/endpoints): a resposta 202
  não significa cancelado. Excesso gera penalidade.
- **Disputas.** A [Plataforma de Negociação](https://developer.ifood.com.br/en-US/docs/food/guides/modules/order/handshake-platform)
  traz a mensagem e as fotos do cliente e aceita, recusa ou contrapropõe até `expiresAt`. É o mais próximo de uma
  mensagem do cliente disponível por API, mas só cobre problema e cancelamento, não conversa livre.
- **Avaliações.** [Ler e responder](https://developer.ifood.com.br/pt-BR/docs/guides/modules/review/details/).
- **Loja.** [Status, pausa e horário](https://developer.ifood.com.br/pt-BR/docs/guides/modules/merchant/endpoints).
- **Catálogo.** [Existe módulo próprio](https://developer.ifood.com.br/en-US/docs/guides/catalog/v2/); não detalhado aqui.

### 3.4 99Food

Fonte: [portal aberto](https://developer-food.99app.com/pt-BR/openapi). As páginas ficam no mesmo endereço, pelo menu lateral.

- Dois protocolos: o próprio, recomendado por ela, e o Open Delivery.
- **Pedido:** webhook `orderNew` e detalhe. Segundo a FAQ, o app da 99Food não precisa ficar aberto.
- **Endereço:** rua, número, bairro, CEP, complemento e coordenadas. Com proteção de privacidade, sobrenome,
  telefone e alguns campos vêm mascarados e a coordenada vem truncada em grau inteiro. **Coordenada mascarada não
  serve para agrupar entrega.**
- **Status:** entrega da loja segue confirmar, pronto, entregue. Entrega da 99Food segue confirmar e pronto.
- **Cancelamento:** lista fixa de motivos, alguns só para entrega da loja. Há cancelamento parcial e resposta a
  pedido de cancelamento ou reembolso do cliente. O webhook de cancelamento não traz o motivo: é preciso consultar o detalhe.
- **Avaliações:** ler, responder e editar a resposta.
- **Cuidado técnico:** ids são inteiros de 64 bits. `JSON.parse` comum corrompe o número; guardar como texto.
- O portal diz que seu conteúdo é confidencial e que as áreas restritas não podem ser repassadas. Aqui há só
  resumo de páginas abertas sem login.

### 3.5 Keeta

- API própria e [Open Delivery](https://api-docs.mykeeta.com/apis/opendelivery), por webhook ou polling.
- Telefone e partes do endereço chegam como `ENC_...`. O `batchDecrypt` decifra até 50 itens por chamada, **só em
  entrega própria ou terceirizada**. No exemplo oficial, rua, CEP e coordenadas vêm abertos.
- Aceite em até 5 minutos na [API própria](https://api-docs.mykeeta.com/apis/standard/docs/orderintegrationguide).
  Pedido de cancelamento do cliente sem resposta em 15 minutos cancela o pedido.
- Em outubro de 2026 a Keeta anunciou [21 novas cidades](https://www.mobiletime.com.br/noticias/06/10/2026/keeta-expande-21-cidades/).
  Só vale priorizar se atender a cidade da loja.

### 3.6 Rappi

- [Aceitar, recusar com motivo e avisar pronto](https://dev-portal.rappi.com/en/api-reference/orders/). Depois de
  aceito, o pedido [não pode mais ser alterado](https://dev-portal.rappi.com/en/frequently-asked-questions/).
- As páginas divergem sobre o prazo de aceite. Na [página lida](https://dev-portal.rappi.com/en/managing-user-orders/) são 6 minutos.
- Dados do cliente só em pedido `marketplace` ou se a Rappi concordar em enviar.
- A FAQ diz que não há aviso de cancelamento, mas a página de webhooks lista `ORDER_EVENT_CANCEL`. Confirmar.

### 3.7 aiqfome

- A V2 é a API vigente, com [autorização por loja via ID Magalu](https://aiqfomedev.discourse.group/t/guia-de-transicao-api-v2-aiqfome-impactos-e-mudancas/27).
- Eventos: pedido novo, lido, pronto, cancelado, reembolso e logística. O webhook é autenticado por uma chave no
  cabeçalho; o anúncio não descreve assinatura do corpo.
- Há [seção Open Delivery](https://developer.aiqfome.com/docs/category/api-open-delivery) no portal. A lista de endpoints não foi lida.
- Existe também o [aiqbridge](https://aiqfomedev.discourse.group/t/apis-do-aiqfome-no-modelo-opendelivery-e-ifood-conheca-o-aiqbridge/155),
  gratuito, que traduz do modelo iFood ou Open Delivery. É de terceiro (apoiado pela aiqfome), logo os dados dos clientes passam por mais uma empresa.

### 3.8 Open Delivery e agregadores

- O [Open Delivery](https://github.com/Abrasel-Nacional/opendelivery) está na versão 1.7.1 (03/08/2026). A
  [2.0 é candidata](https://docs.opendelivery.com.br/en/reference/) e ainda pode mudar. Cobre pedido, endereço,
  status, cancelamento nos dois sentidos, rastreio e cardápio. **Não cobre chat.**
- 99Food ([perfil](https://aderentes.opendelivery.com.br/companies/68f696345e89f79a1563008a)) e Keeta
  ([perfil](https://aderentes.opendelivery.com.br/companies/695eb50ff3768f6c05eef138)) são aderentes.
- iFood: não encontramos adesão. Precisa de adaptador próprio.
- Hubs comerciais brasileiros vendem o serviço ao restaurante, não uma API para outro software. Não encontramos API
  de agregador com preço publicado, nem agregador que prove oferecer chat. **Não recomendamos depender de um agregador:**
  mais um custo, mais um operador de dados e nenhum ganho no chat.

## 4. Exigências para produção

| Plataforma | Exigido | Prazo publicado | Custo publicado |
|---|---|---|---|
| iFood | [CNPJ, CNAE de tecnologia e app completo](https://developer.ifood.com.br/pt-BR). Sem o CNAE, pedir liberação ao suporte. Homologação por módulo, uma tentativa a cada 4 h | Uma [página](https://developer.ifood.com.br/en-US/docs/guides/getting-started/groceries/) fala em cerca de 1 semana e diz que não há prazo fixo | API gratuita |
| 99Food | Cadastro da empresa com auditoria, contrato da loja assinado, 5 pedidos de teste em fluxos definidos e piloto com 1 ou 2 lojas | Não publicado | Não encontrado |
| Keeta | [Cadastro, acordo de confidencialidade, testes de integração e aceite por marca](https://api-docs.mykeeta.com/) | Análise do cadastro em até 5 dias úteis | Não encontrado |
| Rappi | [Credenciais liberadas pela Rappi](https://dev-portal.rappi.com/en/self-onboarding/) e autorização do lojista | Não encontrado | Não encontrado |
| aiqfome | [CNPJ validado, app cadastrado, termos e política de privacidade publicados, aprovação](https://aiqfomedev.discourse.group/t/novo-fluxo-de-criacao-de-aplicativos-de-integracao-api-v2/168) | Não publicado | Não encontrado |

O CNPJ que importa no cadastro de integrador é o **da empresa responsável pelo Whaviso**. Cada restaurante
autoriza depois a própria loja.

**Telas que a homologação confere** e que viram requisito: bandeira do cartão, troco, cupom com quem paga
(plataforma ou loja), observação do item, CPF ou CNPJ na nota, código de coleta, localizador e motivo do
cancelamento. No iFood, também a resposta correta a evento com assinatura inválida, se usarmos webhook.

### 4.1 Dados pessoais do cliente

Os [termos do iFood para desenvolvedores](https://developer.ifood.com.br/pt-BR/terms-of-use/developer/), cláusula 9, determinam:

- tratar dados só no estritamente necessário ao serviço e durante o contrato (9.5);
- não repassar a terceiros fora do serviço, nem de forma agregada ou anonimizada, e não subcontratar o tratamento sem autorização escrita (9.7);
- excluir em definitivo conforme orientação do iFood (9.8);
- comunicar incidente em até 24 horas (9.10 e 9.12).

Consequências práticas:

- Cliente de plataforma **não entra** em campanha, CRM, fidelidade nem WhatsApp promocional.
- Enviar endereço ao motoboy pela Meta, ou a um serviço externo de mapas, é compartilhar com terceiro. Precisa de
  parecer jurídico. Até lá, usar as coordenadas da plataforma e **não geocodificar fora**.
- Nenhuma fonte publicou prazo em dias. O prazo da seção 5.3 é proposta nossa.
- Para 99Food, Keeta, Rappi e aiqfome não lemos o contrato de integrador. Ler antes de assinar.

## 5. Arquitetura proposta

### 5.1 Visão geral

```
plataforma <-> serviço de canais (worker + webhook)
                    |  entrada: canal_eventos -> pedidos, canal_atendimentos
                    |  saída:   canal_comandos (outbox) -> API da plataforma
                    v
              Postgres <-> api (painel) <-> front
```

- **Novo processo `apps/canais`**, com role própria `whaviso_canais` e única chave que decifra credencial de canal.
  A `api` passa a só gravar a credencial, como já faz com LLM.
- **Por que não no `zap`:** ele encerra no boot sem as variáveis da Meta. Uma falha no WhatsApp pararia os pedidos
  do iFood. O custo é mais um serviço na VPS e no deploy.
- Uma única instância consulta cada plataforma por vez, com trava no Postgres.
- Módulo continua sem importar módulo: a integração é por tabela e contrato em `@whaviso/shared`.

### 5.2 Interface `ClienteCanal`

Cada adaptador declara o que sabe fazer. A tela mostra só o que existe naquela plataforma.

```ts
interface ClienteCanal {
  capacidades(): CapacidadesCanal           // inclui chat: 'nenhum' | 'widget' | 'api'
  receberEventos(cred): R<EventoCanal[]>    // polling
  lerWebhook?(req): R<EventoCanal[]>        // valida assinatura do corpo cru
  reconhecer(cred, idsEvento): R<void>      // acknowledgment, só após gravar
  detalharPedido(cred, idExterno): R<PedidoExterno>
  executar(cred, comando): R<ResultadoComando>   // aceitar, preparar, pronto, despachar, entregue, cancelar...
  motivosCancelamento(cred, idExterno): R<MotivoCanal[]>
}
```

- `confirmar` deixa de existir com sentido duplo: vira `reconhecer` (evento) e o comando `aceitar` (pedido).
- Adaptadores: `ifood` e um núcleo `open_delivery` com variações de 99Food e Keeta. Avaliações da 99Food usam o protocolo próprio dela.
- No iFood, usar **fluxo distribuído**: o dono autoriza por código, o que prova a posse da loja e fecha o achado 7.
  O preço é ficar no polling. Se um dia o volume pedir webhook, migrar para centralizado com vínculo verificado.
- Em qualquer plataforma, índice único entre lojas sobre o hash do id externo da loja.

### 5.3 Endereço e contato

**Recomendação: endereço em `enderecos`, no padrão do repositório; contato cifrado à parte.**

- A migration 0006 decidiu que endereço de entrega fica em claro e nunca vai para log. Seguir essa regra faz
  roteirização, despacho, zona e comanda funcionarem sem mudança, e permite comparar endereços em SQL.
- `enderecos.cliente_id` passa a aceitar nulo **só** quando `canal_pedido_id` estiver preenchido (check). Assim
  não se cria cliente falso no CRM.
- Novas colunas: `canal_pedido_id`, `expira_em`, `precisao` (`exata`, `aproximada`, `mascarada`).
- Nome, documento, telefone ou 0800 com localizador vão em `canal_pedido_contato`, cifrados com a chave de canais.
- Hoje só a roteirização grava coordenada. A importação do canal vira exceção documentada quando a plataforma manda o ponto exato.
- **Contrato para quem agrupa entregas:** usar coordenada só com `precisao = 'exata'`; senão, CEP + número
  normalizado; nunca endereço expirado ou mascarado. Não geocodificar endereço de canal.
- **Retenção proposta:** 30 dias após o pedido terminar, ou exclusão antecipada ao desconectar o canal. Uma função
  `security definer`, chamada pelo worker, troca rua, número, complemento, referência e coordenada por texto neutro
  e apaga o contato. Ficam zona, valores e itens. O agrupamento só precisa do endereço com o pedido aberto, então o
  prazo pode cair.
- A anonimização por telefone (`plataforma_lgpd`) não acha cliente de plataforma. Incluir busca pelo código do pedido no canal.
- Payload bruto em `canal_eventos` também é dado pessoal: cifrado e apagado em 7 dias.

### 5.4 Valores e pagamento

- Novas colunas em `pedidos`: `taxa_servico_centavos`, `desconto_loja_centavos`, `desconto_canal_centavos`,
  `pago_no_canal`, `entregue_por` (`loja` ou `canal`). A regra do total passa a incluir taxas e descontos.
- Rever `dinheiro_do_pedido` (0170) e o faturamento (0175): pedido pago no canal nunca aparece como a receber.
- Se o total calculado não bater com o da plataforma, importar mesmo assim com alerta. Rejeitar em silêncio perde venda.
- Mapear o código externo do item ao cardápio para baixar estoque; sem par, importar e avisar.

### 5.5 Status nos dois sentidos

| Whaviso | iFood | 99Food e Keeta (Open Delivery) |
|---|---|---|
| Aceitar (`novo`) | confirm | confirm |
| `em_preparo` | startPreparation | preparing existe no padrão; 99Food e Keeta não o listam |
| `pronto` | readyToPickup | readyForPickup |
| `saiu_entrega`, entrega da loja | dispatch | dispatch |
| `entregue`, entrega da loja | conclusão automática; código de entrega quando exigido | delivered |
| Entrega da plataforma | só recebe o evento | só recebe o evento |

- Um trigger em `pedidos`, igual em ideia ao da 0150, grava em `canal_comandos`. Cobre tela, lote e despacho.
- Mudança que veio da plataforma é marcada na transação e não volta como comando, para evitar eco.
- O kanban é livre e as plataformas não. Mover para trás não gera comando e a tela avisa. Pular etapa gera os comandos que faltam, em ordem.
- **Aceite automático** por loja, opcional. Pedido sem aceite toca alerta com contagem regressiva.
- Comando com falha definitiva aparece no cartão do pedido. Nunca mostrar "avisado" sem resposta da plataforma.
- Repetir comando após erro de rede: consultar o pedido antes de reenviar.

### 5.6 Cancelamento

1. A tela busca os motivos **daquele pedido** na plataforma.
2. O dono escolhe; grava-se um comando `cancelar` e o cartão mostra "cancelamento solicitado".
3. O pedido só vira `cancelado` quando chega o evento. Se recusado, volta ao normal com aviso.
4. O módulo `pedidos` recusa cancelamento direto de pedido vinculado a canal e aponta para esse fluxo.
5. Cancelamento pedido pelo cliente vira item na caixa de atendimento, com prazo visível.

### 5.7 Caixa de mensagens unificada

Como não há API de chat, criar agora uma tabela genérica de mensagens seria construir para algo que não existe.
A caixa junta o que é real:

| Origem | Lê no Whaviso | Responde no Whaviso | Fica no nosso banco |
|---|---|---|---|
| WhatsApp | Sim | Sim | Sim |
| Chat do iFood (widget) | Sim, no painel do widget | Sim, no painel do widget | Não |
| Disputa do iFood | Sim, com mensagem e fotos | Aceitar, recusar, propor | Sim |
| Cancelamento e reembolso 99Food e Keeta | Sim | Aceitar, recusar | Sim |
| Avaliações iFood e 99Food | Sim | Sim | Sim |
| Chat 99Food, Keeta, Rappi, aiqfome | **Não** | **Não** | Não |

- Nova tabela `canal_atendimentos` (tipo, prazo, estado, conteúdo cifrado). `conversas` fica só para WhatsApp.
- A tela lista as duas fontes juntas, por prazo. A `api` monta a lista em SQL, sem um módulo importar o outro.
- Pedido sem chat mostra o motivo e, quando houver, o telefone virtual com localizador.
- Se uma plataforma liberar chat, ela muda a capacidade para `api` e ganha o tipo `chat` na mesma tabela.

### 5.8 Tabelas novas

| Tabela | Papel |
|---|---|
| `canal_eventos` | Entrada. Único por (canal, id do evento). Grava antes do acknowledgment |
| `canal_comandos` | Outbox de saída, com dedupe, tentativas, próxima tentativa e código curto de erro |
| `canal_pedido_contato` | Contato cifrado, com expiração |
| `canal_atendimentos` | Disputas, cancelamentos, reembolsos e avaliações |

`eventos` segue sem dado pessoal. Credencial, telefone, localizador e endereço nunca vão para log. Nenhuma tabela
nova tem DELETE para a `api`; a limpeza é por função restrita.

### 5.9 Pedido sem integração

O lançamento manual continua. Falta dizer de qual plataforma veio e o código externo, para relatório e para não
duplicar se a integração for ligada depois.

## 6. Fases, em ordem de valor

| Fase | Entrega | Depende de | Tamanho |
|---|---|---|---|
| 0 | Cadastros e perguntas às plataformas (seção 7), em paralelo | Dono | Pequeno |
| 1 | Base: `apps/canais`, eventos, outbox, valores e pagamento, endereço com expiração, posse da loja | Nada externo | Grande |
| 2 | iFood completo: receber, aceitar, status, cancelar, disputas, comanda e homologação | Fase 1 e conta iFood | Grande |
| 3 | Chat do iFood pelo widget | Conta iFood e `widgetId` | Pequeno |
| 4 | 99Food, pelo núcleo Open Delivery | Fase 1 e cadastro 99Food | Médio |
| 5 | Caixa unificada e avaliações de iFood e 99Food | Fases 2 e 4 | Médio |
| 6 | Keeta, reaproveitando o núcleo e somando `batchDecrypt` | Atender a cidade | Pequeno a médio |
| 7 | aiqfome | Leitura da referência oficial | Médio |
| 8 | Rappi | Haver loja que use | Médio |

- **Fazer um teste do widget logo que a conta sair**, antes da fase 2 terminar: ele responde ao maior desejo do
  dono e tem risco próprio (cookies, autorização por aparelho). Não confirmamos se o widget exige homologação.
- Cada plataforma entra com uma loja piloto e o app original aberto como reserva até a operação ficar estável.

**Pronto quando (fase 2):** nenhum pedido perdido com o worker reiniciado no meio; aceite dentro do prazo; pedido pago
no app nunca aparece como a receber; cancelamento só após confirmação; uma loja não consegue ligar a loja de outra;
endereço some no prazo; homologação aprovada.

## 7. O que depende do dono

1. Confirmar que o CNPJ responsável pelo Whaviso tem **CNAE de tecnologia**. É o maior risco de bloqueio.
2. Criar as contas de desenvolvedor no iFood e na 99Food. Depois Keeta e aiqfome.
3. Ler e aceitar os contratos, com apoio jurídico nos pontos de dados pessoais, motoboy e mapas.
4. Publicar Termos de Uso e Política de Privacidade que citem as plataformas.
5. Dizer quais plataformas e cidades importam primeiro e quais lojas têm entrega própria.
6. Escolher uma loja piloto e autorizar a conexão no portal de cada plataforma.
7. Decidir: aceite automático ligado ou não, e prazo de retenção (proposta: 30 dias).
8. Confirmar se "iFome" é aiqfome.

**Perguntas a enviar:** há API de chat ou previsão? (todas); o widget exige homologação e aceita uso em sistema de
terceiro com várias lojas? (iFood); por quanto tempo o endereço pode ficar guardado e pode ir ao motoboy por
WhatsApp? (todas); como cancelar e avisar saída pela API? (aiqfome).

## 8. Incertezas

- iFood e aiqfome não foram lidos direto na fonte; ver a nota da seção 1. A ausência de chat no iFood se apoia em
  página antiga, na pergunta ainda aberta no suporte e na falta de qualquer módulo de chat nos resultados.
- iFood: coordenada no pedido, verbo HTTP do pronto e do despacho, tempo da conclusão automática.
- 99Food: a aba Grocery não foi examinada, nem as áreas com login.
- Keeta: a API própria não foi lida por inteiro; lemos os guias de pedido e webhook.
- Rappi: páginas truncadas e duas contradições (prazo de aceite e aviso de cancelamento).
- Documentação muda. Refazer a conferência no início de cada fase.
