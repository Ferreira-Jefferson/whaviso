---
id: kenji-r9-002
severidade: P2
persona: kenji
fase: Configurar as duas (cardápio)
rota: /cardapio
lente: Persona
status: novo
---

## O que eu queria fazer
Cadastrar o Hot roll de R$ 36,00: digitar o nome, digitar o preço e apertar "Salvar".

## O que aconteceu
Depois de digitar o preço, o primeiro clique em "Salvar" não faz nada: a janela "Novo item" continua aberta, sem aviso. O segundo clique salva. Se eu cadastro o item seguinte sem notar, a janela velha ainda está aberta e o preço novo se soma ao antigo: o Missoshiru ficou R$ 3.612,00 e a Água R$ 75,00 (36 mais 12, 7 mais 5). Se eu aperto Tab antes de clicar, salva na primeira.

## Passos
1. Em /cardapio (Kenji Sushi Bar), clicar em "Adicionar item".
2. Preencher "Nome" com "Hot roll 10 peças" e "Preço" com 36 (o foco fica no preço).
3. Clicar em "Salvar". A janela fica aberta e o item não aparece na lista.
4. Clicar em "Salvar" de novo. O item aparece.
5. Editar um item e trocar o preço: o campo mostra "12" sem máscara e vira "R$ 12,00" só quando perde o foco. O clique em Salvar com o foco no preço também se perde.

## Evidência
- Foto com a janela ainda aberta após o primeiro clique: `.claude/personas-qa/estado/personas/kenji/fotos/8832445-item-hotroll.png`
- `ver` depois do 1º clique: `dialog "Novo item"` ainda presente, preço `R$ 36,00` já formatado, item ausente da lista.
- Lista depois do erro encadeado: `Missoshiru R$ 3.612,00` e `Água R$ 75,00`.
- A janela "Nova zona" não tem o problema: clicar em "Criar zona" logo após digitar o motoboy funcionou de primeira.

## Por que isso pesa para mim
Cadastrar 20 itens com um clique perdido cada vez custa tempo. Pior: um preço errado (R$ 3.612,00 num missoshiru) pode ir ao ar sem eu ver, e eu vendo errado.

## Sugestão
O primeiro clique em "Salvar" tem de salvar mesmo com o foco no campo de preço. Se a validação recusar, a janela precisa dizer o motivo.

## Hipótese técnica
O campo de preço do item formata ao perder o foco. O desfoco causado pelo mousedown no botão remonta ou desloca o botão antes do mouseup, e o clique se perde. Ver o componente de moeda usado em `frontend/src/modules/cardapio/` (dialog do item) em comparação com o da zona em `frontend/src/modules/lojas/`. Não confirmei no código.

## Atualização
Vi o mesmo no grupo de opções da Vó Lurdes: digitei só o Nome e o primeiro clique em "Salvar" veio logo depois da digitação e não fechou a janela; o segundo salvou. Em "Novo grupo", isso deixou a janela aberta e o que digitei a seguir sobrescreveu o nome (o grupo nasceu como "Fritas"). Com uma pausa de 0,4 s entre digitar e clicar, salvou de primeira. Esse caso pode ser pressa do navegador de teste, então a evidência firme é só a do campo de preço: lá o clique se perde mesmo com a pausa de uma leitura de tela entre a digitação e o clique, porque o campo reformata ao perder o foco. Nas janelas de zona e de motoboy não aconteceu.
