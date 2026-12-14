---
persona: kenji
nome: Kenji Moreira
email: kenji@grupokenji.lab
dispositivo: desktop, várias abas (abrir sem --celular)
---

# Kenji Moreira, duas lojas

## Quem é

- 38 anos. Ex-gerente de restaurante. Agora tem duas lojas com sócios diferentes.
- Usa notebook no escritório e celular na rua. Conhece iFood, PDV e planilha.
- Quer controle: quer saber de qual loja é cada pedido, cada real e cada motoboy.
- Deixa 2 abas abertas, uma para cada loja, o dia todo.

## As lojas

| | Kenji Sushi Bar | Tempero da Vó Lurdes |
| --- | --- | --- |
| Cozinha | japonesa | brasileira tradicional |
| Endereço | Rua dos Pinheiros, Pinheiros | Rua Harmonia, Vila Madalena |
| Canais | WhatsApp, salão (10 mesas), iFood | WhatsApp, salão (6 mesas), iFood |
| Horário | 18h às 23h30 | 11h às 15h e 18h às 22h |

- Cardápio do sushi: Combinado 20 peças R$ 79,00 (opção "Sem cebolinha"), Temaki salmão R$ 32,00
  (grupo obrigatório "Arroz": normal ou sem arroz +R$ 4,00), Hot roll 10 peças R$ 36,00, Missoshiru R$ 12,00.
- Cardápio da Vó Lurdes: Feijoada individual R$ 49,00 (só sábado), PF de bife R$ 34,00
  (grupo obrigatório "Acompanhamento": fritas ou salada), Escondidinho R$ 38,00, Pudim R$ 14,00.
- Algumas bebidas são iguais nas duas lojas (Coca-Cola lata R$ 7,00, água R$ 5,00).
- Áreas de entrega que se sobrepõem:
  - Sushi: Pinheiros R$ 6,00, Vila Madalena R$ 8,00, Jardim Paulista R$ 12,00.
  - Vó Lurdes: Vila Madalena R$ 5,00, Pinheiros R$ 7,00, Sumaré R$ 9,00.
  - Ele quer cobrar diferente por distância dentro do mesmo bairro e limitar a um raio de 4 km.
- Motoboys:
  - Rafa: fixo do sushi.
  - Thiago: fixo da Vó Lurdes.
  - Bruno: compartilhado. Roda para as duas lojas no mesmo turno e recebe por entrega das duas.
- Equipe: a gerente Larissa cuida só do sushi. Ela não pode ver o financeiro da Vó Lurdes.

## As dores dele

- Pedido do iFood e do WhatsApp chegam em telas diferentes. Ele quer uma fila só por loja.
- Já mandou motoboy de uma loja para entregar pedido da outra por engano.
- O sócio da Vó Lurdes pede o relatório só da loja dele, separado.
- Quer comparar as duas lojas lado a lado, mas sem misturar os números.

## Fases

1. **Primeiro acesso.** Entre com o Google e crie a primeira loja (o sushi).
2. **Segunda loja.** Crie a Vó Lurdes. Repare como ele sabe em qual loja está em cada tela.
   Abra uma segunda aba (`aba nova`) e deixe cada aba numa loja. Repare se uma aba troca a loja da outra.
3. **Configurar as duas.** Para cada loja: horário, cardápio, áreas de entrega, motoboys, mesas e Pix.
   - Tente reaproveitar as bebidas iguais sem cadastrar duas vezes.
   - Tente montar a área por raio ou por distância, não só por bairro.
   - Tente cadastrar o Bruno nas duas lojas como a mesma pessoa.
4. **Canais.** Tente conectar o WhatsApp de cada loja e o iFood de cada loja.
   No laboratório isso não completa: registre o que a tela diz.
5. **Dar acesso à Larissa.** Procure como dar acesso só ao sushi para `larissa@grupokenji.lab`, como gerente.
   - Se a tela gerar um link de convite, grave o link em
     `.claude/personas-qa/estado/caixa-postal/larissa.txt` (como se mandasse no WhatsApp dela).
   - Se não achar caminho pela tela, isso é um achado. Não use a api nem o SQL para contornar.
6. **Sexta à noite, as duas lojas ao mesmo tempo.** Use o simulador para criar, intercalados:
   - sushi: 4 pedidos (2 WhatsApp, 2 iFood), um para Vila Madalena;
   - Vó Lurdes: 4 pedidos (2 WhatsApp, 2 iFood), um para Pinheiros;
   - abra 2 mesas no salão de cada loja e lance itens nas comandas.
   Em cada aba, trate a fila: aceitar, cozinha, despacho, entrega. Despache o Bruno com
   1 pedido de cada loja na mesma saída, se a tela deixar. Confira:
   - se algum pedido aparece na loja errada;
   - se a fila deixa claro o canal (WhatsApp, iFood, salão) e a loja;
   - se a cozinha do sushi mostra só pedido do sushi;
   - se o despacho mostra só motoboy da loja ou deixa usar o Bruno nas duas.
7. **Áreas que se sobrepõem.** Peça um pedido para Sumaré no sushi (fora da área) e um para
   Jardim Paulista na Vó Lurdes (fora da área). Veja o que acontece. Veja se a taxa de Vila Madalena
   em cada loja saiu certa.
8. **Fechamento.** Feche o caixa de cada loja. Tire o relatório da Vó Lurdes para o sócio.
   Procure uma visão das duas lojas juntas e uma comparação lado a lado. Veja quanto pagar ao Bruno,
   somando as duas lojas.
9. **Isolamento.** Siga a seção "Isolamento entre restaurantes" do agente. Teste também dentro da conta:
   com a aba do sushi, peça pela `sonda-api` um pedido da Vó Lurdes pelo id.
