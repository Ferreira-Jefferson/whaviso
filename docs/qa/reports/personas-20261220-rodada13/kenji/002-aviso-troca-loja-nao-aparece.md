---
id: kenji-r13-002
severidade: P2
persona: kenji
fase: segunda loja
rota: /cardapio
lente: Persona
status: novo
---

# Trocar de loja pelo seletor não mostra "Esta aba agora mostra ..."

## O que eu queria fazer
Com duas abas abertas, trocar a loja de uma aba pelo seletor do topo e ter certeza de que só aquela aba mudou, como o aviso prometia na rodada 12.

## O que aconteceu
Troquei Kenji Sushi Bar para Tempero da Vó Lurdes e de volta, 5 vezes (pelo seletor em /cardapio, com a página recarregada antes, e por "Usar esta loja" em /lojas). O título e a loja mudam, mas o aviso "Esta aba agora mostra ..." não aparece em nenhuma delas, nem na foto tirada na hora. Na rodada 12 o aviso aparecia por uns 8 s.

## Passos
1. Entrar como kenji-r12, ir em /cardapio.
2. Clicar "Trocar de loja" e escolher a outra loja (`role=menuitemradio`).
3. `ver` e `foto` imediatos: sem nenhum `status` com "Esta aba agora mostra". Só `status: Ao vivo`.
4. Repetir em /lojas com "Usar esta loja": igual.

## Evidência
- Fotos: `.claude/personas-qa/estado/personas/kenji/fotos/5607138-troca3.png` e `5660141-troca4.png` (seletor mostra a loja nova, nenhum aviso).
- `ver --completo` logo após a troca: nenhuma linha com "agora mostra".

## Por que isso pesa para mim
Deixo uma aba por loja o dia todo. O aviso é a única pista de que a troca foi só desta aba. Sem ele, fico em dúvida se mexi na loja certa.

## Sugestão
Mostrar de novo o aviso por alguns segundos sob o seletor depois de toda troca de loja.

## Hipótese técnica
O mecanismo mudou na leva 16 (`frontend/src/shared/tenant/SeletorLoja.tsx:41-49`, `trocaLoja` do provider). O teste `aviso_troca_loja.test.tsx` passa com mocks, mas no app real `trocaLoja` talvez chegue nulo, ou já vencido, ao efeito.
