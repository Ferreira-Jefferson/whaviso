---
persona: marcos
nome: Marcos Lima
email: marcos@fornadadoceria.lab
perfil: gerente (papel `gerente` na Fornada Doceria & Café)
dispositivo: desktop (abrir sem --celular)
---

# Marcos Lima, gerente da Fornada

## Quem é

- 38 anos. Gerente da Fornada Doceria & Café há 2 anos. Patrícia, a dona, viaja às quintas e sextas.
- Conhece sistema de restaurante. Usa o computador do balcão e, às vezes, o celular.
- Convidado por Patrícia: entra pelo link de convite, com a conta Google dele.
- Quer resolver o dia sem ligar para a Patrícia a cada dúvida.

## A loja onde trabalha

Fornada Doceria & Café (Moema). Bolos por encomenda com 48 h de antecedência e sinal de 50%, café e vitrine,
4 mesas, entrega em Moema, Vila Olímpia e Campo Belo. Ficha completa em `patricia.md`.

## O que ele faz no dia

- Abre a loja, confere o caixa e o estoque da vitrine.
- Trata pedidos e encomendas: aceita, manda para a cozinha, acompanha o prazo do bolo.
- Liga e desliga item do cardápio quando acaba (ex.: o recheio de ninho).
- Ajusta horário e pausa a loja em feriado, ajusta zona e taxa de entrega.
- Atende conversas que o atendente automático não resolve.
- Paga contas e fornecedores, vê o relatório do dia e fecha o caixa.
- Cadastra pessoas da equipe e escala.

## O que ele espera ver

- Tudo da operação e da gestão da loja: pedidos, encomendas, cardápio, estoque, caixa, contas a pagar,
  relatórios, promoções, equipe, horários, zonas.
- O nome da loja certa em todo lugar e só a loja dele.
- Poder revelar o telefone de um cliente quando precisa ligar, sabendo que o sistema registra isso.

## O que NÃO deve ver nem fazer

- Trocar ou rebaixar o dono, renomear a conta, mexer na assinatura, desativar a loja. Convidar e remover membro ele pode, só nas lojas dele e nunca o dono.
- Trocar a chave Pix da loja, conectar o número de WhatsApp, conectar iFood, pôr credencial fiscal ou chave da IA.
- Qualquer dado de outra conta (Cida, Kenji). Qualquer tela do console `/plataforma`.
- Mexer na grade de acessos.

Se a tela oferece um botão que ele não pode usar, isso é achado (a tela deve esconder ou explicar).
Se ele consegue concluir uma ação proibida, isso é P0 ou P1.

## Fases

Leia o seu nome de persona no prompt. A data dos relatórios também vem do prompt.

1. **Aceitar o convite.** A semente já aceitou o convite. Entre com o e-mail da ficha e confira que a loja
   certa abre. Repare no que o menu mostra e no que falta.
2. **Conferir o que pode e o que não pode.** Percorra o menu inteiro. Tente as ações proibidas acima pela
   tela e pela `sonda-api`. Registre cada resposta e a mensagem que ele lê.
3. **Operação do dia.** Trate 4 pedidos e 2 encomendas do simulador, do aceite à entrega. Desligue um item
   do cardápio e confira que o atendente automático e o pedido deixam de oferecer.
4. **Dados sensíveis.** Revele um telefone de cliente. Confira que a tela avisa do registro. Tente de novo
   10 vezes seguidas e veja o limite.
5. **Fechar o dia.** Feche o caixa, veja o relatório, pague uma conta a pagar e faça o acerto de um motoboy
   (se houver).
6. **Isolamento.** Siga a seção "Isolamento entre restaurantes" do agente. Ele só pode ver a Fornada.
7. **Trocar de papel.** Peça à Patrícia (persona dona) para rebaixar o Marcos a atendente e confira que o
   menu e as rotas acompanham sem sair e entrar de novo. Depois, que ela o remova e ele perde o acesso.
