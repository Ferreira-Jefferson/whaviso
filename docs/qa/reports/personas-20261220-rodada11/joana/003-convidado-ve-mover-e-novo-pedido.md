---
id: joana-r11-003
severidade: P2
persona: joana
fase: 2 (pedido_problema)
rota: /pedidos
lente: Produto
status: novo
---

## O que eu queria fazer
Conferir o que muda para um cargo sem permissão de gerir pedidos (convidado, só leitura), para saber o que a equipe sem poder enxerga.

## O que aconteceu
O convidado não vê Cancelar nem Marcar problema (certo). Mas continua vendo "Novo pedido" e "Mover". Ele abre o Mover, toca em "Em preparo Voltar" e em "Entregue Avançar", e nada acontece: o pedido fica na mesma coluna, sem mensagem de erro ou aviso.

## Passos
1. Dona convida leitor-t13@... como "Convidado (só leitura)" (Equipe, Convidar).
2. Entrar com o convite, abrir Pedidos, Mover no pedido pronto, escolher "Em preparo Voltar" e depois "Entregue Avançar".
3. Conferir: o pedido segue em Pronto 1; `ver` sem erro novo na tela.

## Evidência
Permissões do convidado (sonda GET /acessos/minhas): só pedidos:ver e outras de leitura. Foto: .claude/personas-qa/estado/personas/leitor-t13/fotos/1709845-mover.png

## Por que isso pesa para mim
O botão promete uma ação que não funciona e não explica por quê. Quem só pode ler acha que o sistema travou.

## Sugestão
Esconder Mover e Novo pedido sem permissão, ou dizer "Seu cargo não permite".

## Hipótese técnica
Quadro de pedidos esconde Cancelar e Marcar problema por pedidos:gerir, mas não confere a permissão no Mover e no Novo pedido.
