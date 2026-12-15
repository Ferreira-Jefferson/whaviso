---
id: patricia-r3-002
severidade: P2
persona: patricia
fase: Gestão, equipe e isolamento
rota: /campanhas
lente: Persona
status: novo
---

## O que eu queria fazer
Montar a campanha "quem não compra há 30 dias" e deixar pronta para disparar depois, escolhendo a mensagem pelo nome.

## O que aconteceu
O rascunho salva sem mensagem e sem número (a correção da rodada 2 funciona). Mas o campo "Mensagem (template)" só mostra "Nenhuma mensagem cadastrada" e o texto "Ainda não há mensagem de divulgação cadastrada. Você pode salvar o rascunho agora e escolher a mensagem depois." Não existe tela, botão ou link para cadastrar a mensagem. As rotas /templates e /mensagens dão 404. O botão "Disparar campanha" fica desligado. Eu não sei quem cadastra a mensagem nem quando.

## Passos
1. Clientes e marketing, Campanhas, "Nova campanha".
2. Nome "Volta 30 dias", "Sem comprar há (dias)" = 30, "Criar rascunho".
3. Abrir o rascunho e olhar o campo "Mensagem (template)".
4. Procurar no menu qualquer lugar para criar mensagem de divulgação.

## Evidência
- Foto: `.claude/personas-qa/estado/personas-rodada3/patricia/fotos/3488003-campanha.png`.
- `ver`: `option "Nenhuma mensagem cadastrada" [selected]` e `button "Disparar campanha" [disabled]`.
- O alerta do público também diz "Ninguém neste público pode receber a campanha", sem dizer se é por falta de clientes ou de consentimento.

## Por que isso pesa para mim
Eu fico com um rascunho que nunca vai sair e não sei o próximo passo: esperar o suporte, pedir aprovação na Meta, ou criar eu mesma. Sem isso eu volto para o papel e o WhatsApp manual.

## Sugestão
Dizer na própria tela o próximo passo ("A mensagem de divulgação precisa ser aprovada pela Meta. Peça ao suporte do Whaviso em Suporte") com link, ou deixar o dono criar o texto e mandar para aprovação. Separar no alerta "0 clientes no segmento" de "clientes sem consentimento".

## Hipótese técnica
`GET /v1/campanhas/templates` volta lista vazia e o formulário (`frontend/src/modules/campanhas`) só troca o texto do aviso, sem ação.
