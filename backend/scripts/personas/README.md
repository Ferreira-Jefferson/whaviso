# Laboratório de personas

O laboratório roda o whaviso inteiro na sua máquina, isolado do Supabase cloud. Agentes de
persona (`.claude/agents/persona-dono-restaurante.md`) usam o app pela tela, desde o cadastro,
como um dono de restaurante usaria. As fichas das personas ficam em `docs/qa/personas/`.

## O que roda

| Peça | Onde | O que é |
| --- | --- | --- |
| Banco | Docker `whaviso-personas-db`, porta 54399 | Postgres 16 + pgvector, com o shim de auth, as migrations, o seed e `semente_laboratorio.sql` |
| Auth | `auth_local.mjs`, porta 54398 | Imita o Supabase Auth: JWKS, login por id_token do Google, refresh |
| api | porta 3001 | A api real, com `DATABASE_URL` no banco do laboratório |
| zap | porta 3102 (`PERSONAS_ZAP_PORTA`) | O zap real, com WhatsApp falso (webhook assinado por HMAC, sem Meta) |
| atendente | porta 3103 (`PERSONAS_ATENDENTE_PORTA`) | O atendente real, com LLM e embeddings falsos |
| front | porta 5173 | O Vite real, com `VITE_SUPABASE_URL` no auth local |
| Navegador | `navegador.mjs`, um processo por persona | Chromium do Playwright com perfil próprio |
| Clientes | `clientes_simulados.mjs` | Faz o papel do canal WhatsApp ou iFood e cria pedidos pela api |

O app não muda. Só o Google e o Supabase Auth são falsos:
- o navegador troca o script do Google (GIS) por um seletor de conta local;
- o auth local emite um JWT ES256 que a api valida pelo JWKS, como em produção.

## Comandos

Rode de dentro de `backend/`, no Git Bash.

1. Suba tudo: `bash scripts/personas/subir.sh`.
   - Para começar do zero: `bash scripts/personas/subir.sh --recriar-banco`.
     Atenção: isso apaga todos os dados do laboratório (personas, lojas, pedidos).
   - O script recria o banco sozinho quando uma migration, o seed ou a semente mudam
     desde a última subida. Assim, a rodada sempre testa com as correções da leva.
     A saída diz a última migration aplicada: confira antes de soltar as personas.
2. Abra o navegador de uma persona:
   `node scripts/personas/navegador.mjs abrir kenji --email kenji@grupokenji.lab --nome "Kenji Moreira"`.
   - Use `--celular` para a tela de celular e `--visivel` para ver a janela.
3. Use a tela: `node scripts/personas/navegador.mjs kenji ver`, `... kenji clicar "Criar loja"`.
   A lista completa sai em `node scripts/personas/navegador.mjs ajuda`.
4. Faça um pedido chegar:
   `node scripts/personas/clientes_simulados.mjs pedido --loja "Kenji Sushi" --origem ifood --cliente "Ana" --telefone "+5511911112222" --modalidade entrega --bairro Pinheiros --itens "Temaki x2"`.
   - `--loja` aceita o id, o e-mail do dono ou um pedaço do nome. `lojas` lista os três.
   - Converse com o atendente como cliente do WhatsApp (zap e atendente no ar):
     `node scripts/personas/clientes_simulados.mjs conversa --loja <loja> --telefone "+5511988887001" --texto "oi, tem bolo?" [--nome Ana] [--espera 25]`.
     O comando cria o número de WhatsApp falso da loja, assina o webhook e imprime as respostas.
   - Clique de botão do WhatsApp (resposta rápida, `interactive.button_reply`):
     `... botao --loja <loja> --id <id do botão> [--titulo "Rótulo"] [--telefone "+5511988887001"] [--espera 25]`.
     Use o mesmo `--telefone` da conversa. O id é o do botão que o atendente enviou. Equivale a `conversa --botao <id>`.
   - Pix do Asaas falso:
     `... asaas-preparar --loja <loja>` (Pix intermediado, credencial e subconta aprovada),
     `... pix-cobrar --loja <loja> --pedido <código>` (gera a cobrança) e
     `... pix-confirmar --loja <loja> --pedido <código> [--valor centavos]`.
     Um `--valor` menor que a cobrança confirma Pix parcial.
5. Pare tudo: `bash scripts/personas/descer.sh` (o banco continua; `--banco` para o container).

## Rodar uma persona em 3 trechos, um depois do outro

Cada trecho cobre uma fase da trilha (`docs/qa/personas/trilha/README.md`). Os trechos andam em ordem:
o trecho 2 só começa quando a fase 1 da persona fechou, e o trecho 3 só quando a fase 2 fechou.
Motivo: a persona não chega à operação do dia sem ter configurado a loja. Até 19/12/2026 os trechos
rodavam ao mesmo tempo, e a fase 2 e a fase 3 ficavam verdes com a fase 1 aberta.

- Atenção: não abra o trecho de uma fase bloqueada. Confira antes com
  `node scripts/personas/trilha-mapa/fases.mjs <persona>`: a saída diz a fase aberta e o que falta nela.
- Para fechar a fase, rode `node scripts/personas/trilha-mapa/fases.mjs fechar <persona> <fase> --rodada <n>`.
  O comando recusa a fase com etapa fora do verde ou sem a passagem da rodada.
- O paralelo continua entre personas: a Cida na fase 1 e o Kenji na fase 3 rodam ao mesmo tempo.

A semente por etapa (`semente_etapa.mjs`) recria pela api o estado da fase já fechada. Assim, o trecho
seguinte não repete a configuração pela tela.

| Trecho | O que a persona faz | Semente | Começa quando |
| --- | --- | --- | --- |
| 1. Configuração (fase 1) | Cria a conta e a loja pela tela, depois configura tudo | Nenhuma | sempre |
| 2. Operação do dia (fase 2) | Canais, pedidos, cozinha, despacho, entrega | `--ate equipe` | a fase 1 fechou |
| 3. Fechamento e relatórios (fase 3) | Caixa, acerto, contas, relatórios, isolamento | `--ate pix` | a fase 2 fechou |

Regras dos trechos:
- O trecho 1 não usa semente. Ele passa pela criação real da conta e da loja pela tela, com a
  aprovação da operadora. É o único que testa o primeiro acesso do dono. Use o e-mail da ficha.
- Os trechos 2 e 3 usam um e-mail próprio (`--trecho 2` ou `--trecho 3`). O e-mail de cada trecho
  fica distinto do da ficha, então duas contas nunca se misturam.
- Cada trecho abre o próprio navegador, com o nome `<persona>-t<n>` (ex.: `cida-t2`).
- Rode a semente antes de abrir o navegador do trecho.
- A semente traz a configuração completa. O trecho 2 já tem loja aberta, cardápio, zonas, motoboys,
  Pix e equipe. O trecho 3 tem o mesmo, menos a equipe.
- O trecho 3 precisa de pedidos para fechar o dia. Antes de fechar o caixa, crie alguns pedidos com o
  simulador e trate-os na tela até a entrega.

### Comandos da semente

Rode de dentro de `backend/`, com o laboratório no ar (`subir.sh`).
Lista de etapas: `node scripts/personas/semente_etapa.mjs etapas`.

| Persona | Trecho 2 | Trecho 3 |
| --- | --- | --- |
| Cida | `node scripts/personas/semente_etapa.mjs cida --ate equipe --trecho 2` | `node scripts/personas/semente_etapa.mjs cida --ate pix --trecho 3` |
| Kenji | `node scripts/personas/semente_etapa.mjs kenji --ate equipe --trecho 2` | `node scripts/personas/semente_etapa.mjs kenji --ate pix --trecho 3` |
| Patrícia | `node scripts/personas/semente_etapa.mjs patricia --ate equipe --trecho 2` | `node scripts/personas/semente_etapa.mjs patricia --ate pix --trecho 3` |

E-mail de cada trecho: `cida-t2@marmitariadacida.lab`, `kenji-t2@grupokenji.lab`,
`patricia-t2@fornadadoceria.lab` (troque `t2` por `t3` no trecho 3). Abra o navegador assim:
`node scripts/personas/navegador.mjs abrir cida-t2 --celular --email cida-t2@marmitariadacida.lab --nome "Aparecida Santos"`.

A semente é idempotente: rodar de novo com o mesmo e-mail pula o que já existe.
Etapas aceitas em `--ate`: `conta`, `loja`, `loja2` (só Kenji), `primeiros_passos`, `horarios`, `zonas`,
`motoboys`, `mesas`, `cardapio`, `pix`, `equipe`. Qualquer etapa depois de `equipe` (canais, pedidos,
caixa...) semeia a configuração inteira, porque a persona faz o resto pela tela.

### Quais fases da ficha cada trecho cobre

| Persona | Trecho 1 (configuração) | Trecho 2 (operação) | Trecho 3 (fechamento) |
| --- | --- | --- | --- |
| Cida | fases 1 e 2 | fases 3, 4 e 5 | fases 6 e 7 |
| Kenji | fases 1, 2, 3 e 5 | fases 4, 6 e 7 | fases 8 e 9 |
| Patrícia | fases 1, 2 e 3 | fases 4, 5 e 6 | fases 7, 8 e 9 |

A fase 8 de Cida (celular) vale para os 3 trechos. A semente de Patrícia não cria ficha técnica
nem estoque (fase 3). No trecho 2, quem quiser o custo do bolo cadastra pela tela.

### Equipe e admin da plataforma

As personas de equipe entram na semente da loja onde trabalham, já com o convite aceito:

| Persona | Perfil | Semente que cria | E-mail |
| --- | --- | --- | --- |
| Joana | atendente | `cida --ate equipe` | `joana@marmitariadacida.lab` |
| Marcos | gerente | `patricia --ate equipe` | `marcos@fornadadoceria.lab` |
| Tânia | financeiro (nas 2 lojas) | `kenji --ate equipe` | `tania@grupokenji.lab` |
| Diego | motoboy (sem login) | `cida --ate motoboys` cadastra o Diego | `diego@marmitariadacida.lab` (deve ser barrado) |

Com `--trecho <n>`, o e-mail leva o sufixo (`joana-t2@marmitariadacida.lab`). Rodar de novo não duplica convite.

O admin da plataforma tem semente própria, sem etapa: `node scripts/personas/semente_etapa.mjs admin`.
Ela cria `helena@whaviso.lab` (admin) e um usuário por papel do console, para a fase "papéis do console":
`suporte@`, `financeiro@`, `operador@` e `convidado@whaviso.lab`. A semente do laboratório já traz
`operadora@whaviso.lab` (admin), que aprova os e-mails.

### O que a semente cria

Tudo pela api, como o navegador faz:
- a aprovação do e-mail pela operadora, o login com o auth local, a conta e a loja (Kenji tem duas);
- horários, zonas de entrega, motoboys (Bruno, de Kenji, atende as duas lojas), mesas do salão;
- cardápio com categorias, grupos obrigatórios e opcionais, e itens;
- Pix da loja (chave fictícia) e a equipe (convite de Larissa para Kenji, atendente e pessoas de Patrícia).
  O link do convite fica em `caixa-postal/<nome>-t<n>.txt`, como se o dono o mandasse pelo WhatsApp.

Os dados que a ficha não traz são fictícios: endereço, chave Pix, horários de Kenji e Patrícia, valor do
motoboy. Os dados de cada persona ficam em `semente_etapa.mjs`.

## Comandos do navegador para telas com nomes repetidos

- `clicar "Continuar com Google"` funciona por texto: o botão é só visual e o navegador clica no ponto da tela.
- `selecionar "Loja" "Tempero da Vó Lurdes"` escolhe o `<select>` ou combobox, não o botão de mesmo nome.
- Dois alvos com o mesmo nome? Escolha o papel com um prefixo: `botao:`, `link:`, `aba:`, `item:`,
  `select:` (ex.: `clicar "botao:Trocar de loja"`, `selecionar "select:Loja" "..."`). Ou passe o
  índice: `clicar "Loja" 1`. Quando há mais de um alvo, o comando avisa quantos bateram.

## Limites do navegador do laboratório (não são defeito do produto)

Estes casos vieram do navegador de teste, não da tela. A persona real não os vê.
Não registre nenhum deles como achado na trilha. A rodada anota só o que o usuário vê.

| Caso | Causa no laboratório | Como contornar |
| --- | --- | --- |
| "Continuar com Google" não clica por texto | O botão é só visual | `clicar "Continuar com Google"`: o navegador clica no ponto da tela (0d4df05) |
| `selecionar "Loja"` cai no botão de mesmo nome | Dois alvos com o mesmo rótulo | Prefixo `select:` ou índice (ver a seção acima) |
| "Cancelar" do Novo grupo parece não responder | O comando por texto falha, o botão funciona | Confira com `ver` se o diálogo fechou |
| Lista "Adicionar item ao combo" estoura o tempo no `selecionar` | Limite da ferramenta | Foque a lista, use as setas e clique em Adicionar |
| Segundo perfil em modo celular não entra | Perfil novo sem login | Abra o perfil já logado (`--celular` com o e-mail do trecho) |

Antes de abrir um achado, repita o passo pelo teclado ou com o prefixo de papel. Se funciona, o caso é do navegador:
registre a causa aqui e não na trilha.

## O ciclo de acesso

O produto só deixa criar conta quem a equipe Whaviso aprovou (`acessos_login`). No laboratório,
a operadora `operadora@whaviso.lab` faz esse passo pela tela `/plataforma/acessos-login`.
Quem entra por convite de um dono não precisa dessa aprovação.

## Estado

Fica em `.claude/personas-qa/estado/` (fora do git):
- `logs/`: auth, api, front e migrations;
- `personas/<persona>/`: perfil do navegador, `fotos/`, `diario.log` dos comandos;
- `caixa-postal/`: recados entre personas (ex.: o link de convite que o dono "manda pelo WhatsApp");
- `compartilhado/`: ids de cada persona para o teste de isolamento.

## Limites

- Sem Meta real: conectar número de WhatsApp pela tela não completa. A conversa do cliente vem do simulador (`conversa`), pelo zap com WhatsApp falso.
- O LLM, os embeddings, o Asaas, o emissor de nota fiscal e o geocodificador são falsos e determinísticos. Ligam só com `LABORATORIO_PERSONAS=1` fora de produção. Nada sai para a internet: nenhum WhatsApp, Pix, LLM pago ou nota fiscal real.
- O LLM falso classifica por palavra-chave e responde com o que a ferramenta devolve (cardápio, conhecimento). Não conversa livre.
- O Asaas falso aceita qualquer chave e devolve um copia-e-cola fixo. O Pix só "paga" quando o simulador confirma (`pix-confirmar`).
- Sem iFood homologado: a sincronização responde "não integrado". Pedidos do iFood vêm do simulador.
- Sem e-mail: o boas-vindas fica na fila `emails_outbox`.
- O Git Bash converte `/rota` em caminho do Windows. O navegador desfaz isso sozinho.
  Em outros comandos, use `MSYS_NO_PATHCONV=1`.
