# Decisões adotadas para a revisão de simplicidade

O dono pediu para iniciar os ajustes em 21/12/2026 sem responder as 18 decisões
de [revisao-temas.md](revisao-temas.md). Pela regra do ciclo, cada decisão segue a
opção recomendada abaixo. O dono pode trocar qualquer uma: a troca vira uma
correção nova.

| # | Tema | Decisão adotada | Motivo |
| --- | --- | --- | --- |
| 1 | 1 | O sinal devolvido no cancelamento vira uma linha "a devolver" no caixa. | O dinheiro que sai do caixa precisa aparecer no fechamento. |
| 2 | 2 | O pedido em problema não conta como dívida de fiado. Volta a contar quando o problema se resolve e o pedido segue como entregue. | É a regra do caixa, que é quem recebe o dinheiro. |
| 3 | 3 | A loja sem chave de IA fica só com o casador de texto. O que ele não reconhece repete a pergunta. | Sem chave não há LLM. Nunca confirme por palpite. |
| 4 | 4 | A taxa de entrega fica numa linha à parte. O total mostra produtos, taxa e soma. | O dono separa o que vende do que repassa ao motoboy. |
| 5 | 7 | O acerto do motoboy não pede período para pagar. Paga o saldo em aberto. O período serve só para consulta. | Saldo corrente não perde entrega nem cria data falsa. |
| 6 | 8 | A forma de pagamento é obrigatória no Entregue, num toque. Vem marcada a forma que o cliente informou. | O caixa precisa da forma. O toque já vem preenchido. |
| 7 | 11 | O motoboy fora da área recebe o maior valor das zonas da loja, editável na hora. | Regra determinística e simples. O motoboy não sai com R$ 0,00. |
| 8 | 16 | O documento do Conhecimento escrito pela dona nasce aprovado. | Ela é a dona da informação. |
| 9 | 17 | O pedido entregue com o caixa fechado entra sozinho no próximo caixa, numa linha marcada. | O dono não lança à mão o que já sabe. |
| 10 | 18 | A tela diz: "Seu acesso ainda não foi liberado. Peça ao dono da loja para liberar em Equipe." O motoboy continua sem painel e usa o link. | A frase diz o que fazer e para quem pedir. |
| 11 | 19 | O convite manda o link por e-mail quando o envio de e-mail existir. Sem envio de e-mail, a tela oferece "Enviar pelo WhatsApp" (link wa.me) além de "Copiar". | Menos passos sem criar infraestrutura nova. |
| 12 | 20 | A loja nova vem com segunda a sábado preenchidos como sugestão. O dono confirma nos primeiros passos antes de a loja abrir. | Corta cliques sem abrir a loja num horário errado. |
| 13 | 29 | A ação que se desfaz troca a confirmação pelo Desfazer. A ação sem volta mantém a confirmação. | Menos atrito sem risco. |
| 14 | 30 | O credor da conta a pagar fica opcional. | A conta avulsa não precisa de cadastro. |
| 15 | 31 | "Acabou hoje" é a opção padrão ao desligar um item. O item volta sozinho no dia seguinte. | É o caso mais comum no restaurante. |
| 16 | 35 | O pedido LGPD anonimiza o titular em todas as lojas de uma vez, só pelo telefone. | O direito é da pessoa, não da loja. |
| 17 | 36 | Sem e-mail diário por ora. O alerta aparece no topo do console da plataforma. | Não há envio de e-mail no produto hoje. |
| 18 | 39 | O mapa do fluxo do atendente fica só leitura. Nenhuma rodada nova de layout. | Ele custou 5 rodadas e não é usado para editar. |
