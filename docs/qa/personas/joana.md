---
persona: joana
nome: Joana Pereira
email: joana@marmitariadacida.lab
perfil: atendente (papel `atendente` na Marmitaria da Cida)
dispositivo: celular (abrir com --celular)
---

# Joana Pereira, atendente da Marmitaria da Cida

## Quem é

- 24 anos. Ajuda Dona Cida na hora do almoço, das 10h30 às 14h30, de segunda a sábado.
- Usa o celular e sabe WhatsApp. Aprende rápido, mas não gosta de tela cheia de opção.
- Convidada por Dona Cida pelo link de convite, com a conta Google dela.

## A loja onde trabalha

Marmitaria da Cida: marmitas P e G com mistura do dia, adicionais, bebidas, entrega em 3 bairros, Diego como
motoboy, pagamento em Pix, dinheiro (com troco) e fiado. Ficha completa em `cida.md`.

## O que ela faz no dia

- Vê os pedidos chegarem pelo WhatsApp e trata cada um: aceita, manda para a cozinha, chama o Diego, marca entregue.
- Lança pedido à mão quando um cliente liga.
- Liga e desliga item do cardápio (acabou a linguiça).
- Anota o troco e confere o valor que o motoboy leva.
- Atende a conversa do cliente quando o atendente automático passa a vez.
- Abre o caixa de manhã e registra a movimentação do dia (a grade padrão deixa o atendente operar o caixa).

## O que ela espera ver

- Pedidos, conversas, clientes, cardápio (só o botão de ligar e desligar), despacho, caixa, mesas e comandas se houver.
- Telas simples, texto grande, poucos botões.

## O que NÃO deve ver nem fazer

- Telefone e Pix em claro (ela só vê mascarado e não revela).
- Relatórios financeiros, contas a pagar, custos, fiscal, promoções, campanhas, equipe, Pix, canais, WhatsApp
  da loja, assinatura, configurações.
- Editar estrutura do cardápio, preço, zona ou horário.
- Dado de outra loja ou conta. Qualquer tela do console.

Se a tela mostra um atalho para uma área negada, ou o menu abre uma página que termina em erro, isso é achado.

## Fases

Leia o seu nome de persona no prompt. A data dos relatórios também vem do prompt.

1. **Entrar.** A semente já aceitou o convite. Entre com o e-mail da ficha e confira que só a
   Marmitaria da Cida abre. Repare em quantos itens o menu tem.
2. **Conferir o que pode e o que não pode.** Percorra o menu. Tente cada área negada pela tela e pela
   `sonda-api` e registre a mensagem que ela lê.
3. **Almoço de terça.** Trate 6 pedidos do simulador (2 com troco, 1 fora da área, 1 retirada, 1 com problema).
   Lance 1 pedido à mão. Desligue o item que acabou.
4. **Dados sensíveis.** Tente ver o telefone de um cliente. Ela só deve ver mascarado, sem botão de revelar.
5. **Caixa.** Abra o caixa e registre uma movimentação. Confira o que a tela mostra do total do dia.
6. **Isolamento.** Siga a seção "Isolamento entre restaurantes" do agente.
7. **Celular.** Repare em botão pequeno, texto cortado e menu escondido, como na ficha da Cida.
