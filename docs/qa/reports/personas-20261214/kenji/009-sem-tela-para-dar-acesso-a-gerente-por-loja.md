---
id: kenji-009
severidade: P1
persona: kenji
fase: 5 Dar acesso à Larissa
rota: /pessoas, /lojas
lente: Persona
status: novo
---

## O que eu queria fazer

Dar à gerente Larissa (larissa@grupokenji.lab) acesso só ao Kenji Sushi Bar, como gerente, sem ela ver o financeiro da Vó Lurdes.

## O que aconteceu

Não achei nenhum caminho. A tela Pessoas cadastra quem trabalha na loja (nome, cargo, telefone, Pix): não pede e-mail e não dá login. A lista de cargos (Motoboy, Ajudante de cozinha, Atendente, Cozinheira, Garçom, Marmiteira, Recepção) não tem "Gerente". Lojas, Canais, Atendente e Suporte não têm "convidar". Não há link de convite para mandar no WhatsApp da Larissa. Não gravei nada em `caixa-postal/larissa.txt`, porque não existe link.

## Passos

1. Pessoas, aba Equipe, Nova pessoa: campos Nome, Cargo, Telefone, Observações, Veículo, Pix. Sem e-mail.
2. Pessoas, aba Cargos: lista fixa, sem gerente.
3. Menu Configuração: Lojas, Agenda, Pessoas, Canais, Atendente, Suporte. Nenhum convite.
4. Rotas `/equipe`, `/acessos`, `/convites`: página 404.

## Evidência

- `ver` da aba Cargos (7 cargos, sem gerente). Foto da janela Nova pessoa: `.claude/personas-qa/estado/personas-rodada1/kenji/fotos/6711201-nova-pessoa.png`.

## Por que isso pesa para mim

Com duas lojas e sócios diferentes, preciso de um gerente por loja. Hoje só eu entro. Se eu emprestar o meu login para a Larissa, ela vê o financeiro da Vó Lurdes e o caixa do sócio. Sem isso o sistema só serve para o dono sozinho.

## Sugestão

Em Pessoas (ou Lojas), "Convidar pessoa com acesso": e-mail, papel (gerente, atendente, cozinha), lojas permitidas (marcar só o sushi) e um link de convite para copiar e mandar pelo WhatsApp.

## Hipótese técnica

O convite existe só na api (conhecido pelo orquestrador); falta a tela no front.
