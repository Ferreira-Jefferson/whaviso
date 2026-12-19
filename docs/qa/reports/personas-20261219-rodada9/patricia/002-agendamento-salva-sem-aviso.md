---
id: patricia-r9-002
severidade: P2
persona: patricia
fase: pix
rota: /lojas
lente: Persona
status: novo
---

# "Salvar agendamento" (antecedência e sinal da encomenda) não mostra nenhum aviso de que salvou

## O que eu queria fazer
Configurar a encomenda com 48 horas de antecedência e sinal de 50%, e ter certeza de que ficou guardado.

## O que aconteceu
Em Editar loja, aba Horários, aba Agendamento, preenchi antecedência e sinal e cliquei em "Salvar agendamento". Nada na tela muda: não há "Salvo", toast ou borda. Só dá para saber que gravou recarregando a página (gravou: 48 h e 50% voltaram). Na aba vizinha, "Horário de atendimento", o aviso "Salvo: 08:00 às 19:00" aparece.

## Passos
1. /lojas, Editar, aba Horários, aba Agendamento.
2. Escolher "24 horas", antecedência 48, sinal 40 (ou 50).
3. Clicar em "Salvar agendamento" e olhar a tela.
4. Recarregar, abrir a mesma aba: os valores estão salvos.

## Evidência
- `ver` depois do clique: `status:` vazio, sem texto de confirmação.
- Foto: `.claude/personas-qa/estado/personas/patricia/fotos/8418026-salvo40.png` (o botão "Salvar agendamento" e o selo "24 horas" iguais antes e depois).

## Por que isso pesa para mim
O sinal define quanto cobro do cliente. Sem confirmação eu clico várias vezes ou fico com medo de que não guardou.

## Sugestão
Mostrar "Salvo: antecedência 48 h, sinal 50%" no mesmo estilo do aviso do horário.

## Hipótese técnica
O formulário do agendamento (aba "Agendamento" da disponibilidade) não tem o status de sucesso que a aba de horários tem. Ver `frontend/src/modules/lojas/disponibilidade/`.
