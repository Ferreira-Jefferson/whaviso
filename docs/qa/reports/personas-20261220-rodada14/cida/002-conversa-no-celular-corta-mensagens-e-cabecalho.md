---
id: cida-r14-002
severidade: P2
persona: cida
fase: Operação do dia (fase 2)
rota: /conversas
lente: Persona
status: novo
---

## O que eu queria fazer
Abrir a conversa da Ana Paula no celular e ler o aviso "O pedido está em preparo" que o sistema mandou para ela.

## O que aconteceu
A conversa abre, mas o cabeçalho fica espremido (nome "A...", selo "Com a automação" e "Janela de 24h aberta" quebrados em várias linhas). O botão "Assumir atendimento" cobre o texto do cabeçalho. Os balões das mensagens passam da borda direita e o texto aparece cortado ("Como você prefere", "Total R$ 2").

## Passos
1. Abrir o navegador no celular (`--celular`) e ir em Conversas.
2. Tocar na conversa "Ana Paula" (pedido MC-261220-002 em preparo).
3. Tirar a foto da tela.

## Evidência
Foto: `.claude/personas-qa/estado/personas/cida/fotos/8091838-conversa-aviso.png`. A árvore de acessibilidade tem o texto inteiro; só o visual corta.

## Por que isso pesa para mim
Eu só uso o celular. Não consigo ler o que o cliente recebeu nem o que a automação respondeu, e o botão para assumir o atendimento atrapalha a leitura.

## Sugestão
No celular, o cabeçalho da conversa deve empilhar os itens e os balões devem quebrar a linha dentro da tela.

## Hipótese técnica
Contêiner da conversa sem `min-w-0` ou com largura fixa dentro de um flex, na tela de Conversas em largura de celular. Não li o código.

Nota: pertence à etapa "celular" (fase 3); não entra na trilha da fase 2.
