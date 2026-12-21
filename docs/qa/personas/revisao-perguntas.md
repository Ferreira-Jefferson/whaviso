# Perguntas da revisão de simplicidade

Cada ponto verde ou verificado da trilha passa por estas perguntas. O campo
`revisao` do ponto cita, em `perguntas`, o número de cada pergunta que motivou
a sugestão.

## A. Usuário final: dono, equipe, motoboy e cliente no WhatsApp

1. **Passos:** quantos cliques, telas ou mensagens a tarefa leva? Dá para cortar algum? Cabe uma ação em lote?
2. **Dado já conhecido:** o sistema pede algo que já sabe? Exemplos: o telefone que vem do WhatsApp, o endereço do pedido anterior, o CEP que já dá a rua, o horário da loja.
3. **Valor padrão:** um valor já preenchido serviria a 80% dos casos?
4. **Entrada livre:** o sistema entende maiúscula, acento, erro de digitação e frase longa? Entende áudio ou foto?
5. **Erro do usuário:** o sistema explica o que fazer, ou só repete a pergunta? Existe desfazer?
6. **Retorno:** o usuário sabe se a ação deu certo, falhou ou ainda está em andamento?
7. **Linguagem:** o dono de um restaurante pequeno entende cada termo da tela?
8. **Celular:** a tela funciona com uma mão, em tela pequena e com internet ruim?
9. **Acessibilidade:** o contraste e o tamanho de toque servem? A tela funciona pelo teclado e com leitor de tela?
10. **Interrupção:** quem para no meio retoma de onde parou?
11. **Horário de pico:** a tarefa funciona com a cozinha cheia e pouco tempo para olhar a tela?
12. **Aviso:** o usuário precisa ficar olhando a tela, ou o sistema avisa quando algo acontece?
13. **Consistência:** a mesma ação funciona do mesmo jeito em todas as telas?
14. **Existência:** alguém usa esse ponto? Ele pode juntar com outra tela ou sumir?

## B. Automação e inteligência

15. **Fazer sozinho:** o sistema pode calcular, conferir ou agendar algo que hoje pede ao humano?
16. **Determinístico ou LLM:** uma regra resolve, ou o ponto precisa entender intenção? Pese o custo por loja, a demora, a previsibilidade e o que acontece quando a LLM falha.
17. **LLM sem necessidade:** a LLM gasta dinheiro onde uma regra bastaria?
18. **Ação sem volta:** uma ação que não se desfaz (cobrar, cancelar, enviar) depende só da LLM? Isso não pode acontecer.
19. **Dado de fora:** uma fonte externa evita digitação? Exemplos: o CEP, os dados da Meta, o Pix.

## C. A correção resolveu a causa?

20. **Causa ou sintoma:** a correção está na origem (banco, api) ou só na tela?
21. **Mesmo defeito em outro lugar:** o defeito aparece em outra tela, numa mensagem de WhatsApp, num relatório ou em outra persona?
22. **Casos vizinhos:** a correção cobre o vazio, o limite, a virada de dia e de mês, o fuso e os centavos?
23. **O teste:** o teste prova o que o usuário vê, ou só um detalhe interno?
24. **Achado falso:** um dado inventado no laboratório criou ou escondeu o problema?

## D. Manutenção por humanos

25. **Lugar único:** cada regra fica num lugar só, ou está duplicada entre o front e o back?
26. **Complexidade sem motivo:** existe abstração, configuração ou opção que ninguém usa?
27. **Leitura:** um dev novo entende o código sem ajuda? O comentário diz o porquê?
28. **Fronteiras:** o código respeita as regras do projeto? Módulo não importa módulo, e a api fala com o zap pelo outbox.
29. **Peças por mudança:** quantos arquivos e serviços mudam para alterar essa regra?

## E. Custo e operação

30. **Custo por uso:** quanto custa cada chamada de LLM, cada template pago da Meta e cada consulta pesada? A janela de 24h do WhatsApp evita um template?
31. **Desempenho:** existe consulta repetida (N+1)? Alguma tela ou painel fica lento com volume real?
32. **Falha em produção:** alguém fica sabendo quando esse ponto falha? Existe log ou alerta?
33. **Suporte:** o dono resolve o problema sozinho, ou precisa chamar alguém?

## F. Segurança e dados

34. **Dado sensível:** o ponto expõe ou loga telefone, Pix ou endereço?
35. **Permissão e isolamento:** cada papel vê só o que precisa? Uma loja nunca vê dado de outra?
36. **LGPD:** o ponto coleta só o necessário?
37. **Confirmação na medida:** a ação sem volta pede confirmação? A ação que se desfaz não pede, para não criar atrito?

## G. O próprio processo de QA

38. **Rodadas:** quantas rodadas o ponto levou para ficar verde, e por quê? O que evitaria as rodadas extras? O verde veio da tela ou só do teste?
