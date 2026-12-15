---
id: cida-001
severidade: P1
persona: cida
fase: Deixar a loja pronta
rota: /lojas (Editar loja > Horários > Horário de atendimento)
lente: Persona
status: novo
---

## O que eu queria fazer

Eu queria dizer que a marmitaria abre de segunda a sábado, das 10h30 às 14h30.

## O que aconteceu

Loja recém-criada: os 7 dias mostram "Fechado" e "Sem horário cadastrado.". Nenhum dia tem botão, campo ou link para cadastrar um horário. Não achei jeito de abrir a loja por esta tela. Toquei no nome do dia e nada aconteceu.

## Passos

1. Entrar como Cida, criar a loja "Marmitaria da Cida".
2. Na lista de lojas, abrir "Editar" (a tela abre sozinha) e tocar na aba "Horários".
3. Olhar os 7 dias. A árvore da tela não tem nenhum botão dentro da lista.

## Evidência

- Foto: `.claude/personas-qa/estado/personas-rodada1/cida/fotos/4086800-horarios-fim.png`
- `ver`: cada dia só mostra `text: Segunda-feira Fechado` e `paragraph: Sem horário cadastrado.`

## Por que isso pesa para mim

Sem horário, a loja fica "Fora do horário agora" e "Atendente em silêncio". Eu não consigo ligar a minha loja. Ia desistir do sistema no primeiro dia.

## Sugestão

Todo dia fechado deve ter o botão "Abrir neste dia". Melhor ainda: perguntar o horário na criação da loja.

## Hipótese técnica

`frontend/src/modules/lojas/disponibilidade/EditorHorarioAtendimento.tsx:107-108`: o botão "Abrir neste dia" (linha ~191) fica dentro do ramo `else` do teste `ativas.length === 0 && inativas.length === 0`. Dia sem nenhum horário só mostra o texto "Sem horário cadastrado.", sem botão. O texto `ativas.length === 0 ? 'Abrir neste dia'` nunca é usado para dia vazio.
