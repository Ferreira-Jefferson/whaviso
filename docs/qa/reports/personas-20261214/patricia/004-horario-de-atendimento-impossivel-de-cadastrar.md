---
id: patricia-004
severidade: P1
persona: patricia
fase: 1. Primeiro acesso
rota: /lojas (aba Disponibilidade)
lente: Engenharia
status: novo
---

# Loja nova não consegue cadastrar horário de atendimento

## O que eu queria fazer
Dizer que a doceria abre de terça a sábado, das 9h às 19h.

## O que aconteceu
Todo dia mostra "Sem horário cadastrado." e não há botão para criar o primeiro horário. O botão "Abrir neste dia" só aparece em dia que já tem horário. A loja fica "Fora do horário agora" e o atendente fica em silêncio.

## Passos
1. Criar a loja.
2. Abrir a loja, aba de disponibilidade.
3. Olhar qualquer dia da semana.

## Evidência
Texto "Sem horário cadastrado." em todos os dias, sem ação ao lado. Status da loja: "Fora do horário agora / Atendente em silêncio".

## Por que isso pesa para mim
Sem horário, o atendente nunca responde cliente. Eu acharia que o produto está quebrado e desistiria no primeiro dia.

## Sugestão
Mostrar "Abrir neste dia" também no dia vazio. Ou criar o padrão "seg a sex, 9h às 18h" ao criar a loja.

## Hipótese técnica
Em `frontend/src/modules/lojas/disponibilidade/EditorHorarioAtendimento.tsx` (linhas ~105 a 190), o botão fica só no ramo `else` do ternário que testa `ativas.length === 0 && inativas.length === 0`.
