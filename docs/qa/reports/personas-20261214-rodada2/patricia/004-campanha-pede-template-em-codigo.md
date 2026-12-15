---
id: patricia-r2-004
severidade: P2
persona: patricia
fase: 6. Trazer o cliente de volta
rota: /campanhas
lente: Persona
status: novo
---

## O que eu queria fazer
Montar uma campanha para quem não compra há 30 dias.

## O que aconteceu
O formulário tem "Sem comprar há (dias)" (isso melhorou). Mas o campo "Template aprovado" é um texto livre com o exemplo `chave_do_template`, sem lista e sem explicação do que é. "Número de origem" só diz "Nenhum número conectado". Ao clicar em "Criar rascunho" sem template: "Informe o template aprovado." Não consigo nem salvar um rascunho. Não disparei nada.

## Passos
1. Campanhas, "Nova campanha".
2. Nome "Sumidos 30 dias", "Sem comprar há" 30, "Criar rascunho".

## Evidência
- Foto: `.claude/personas-qa/estado/personas-rodada2/patricia/fotos/0290880-campanha-ajuda.png`.
- `alert: Informe o template aprovado.`

## Por que isso pesa para mim
Não sei o que é template nem onde cadastrar. Para mim a campanha é "escrever a mensagem e escolher quem recebe".

## Sugestão
Deixar escrever o texto da mensagem na própria tela e explicar que a Meta precisa aprovar. Se houver lista de templates, mostrar como escolha. Permitir rascunho sem número.

## Hipótese técnica
Campo `template` obrigatório no schema de campanha, sem catálogo de templates.
