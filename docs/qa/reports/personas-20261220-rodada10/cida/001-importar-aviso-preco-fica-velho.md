---
id: cida-r10-001
severidade: P2
persona: cida
fase: 1 (configuração, etapa cardapio)
rota: /cardapio
lente: Persona
status: novo
---

# Importar por texto: o aviso "Falta o preço" fica na tela depois de eu corrigir a lista

## O que eu queria fazer
Colei uma lista com preço 0, vi o aviso, apaguei tudo e colei a lista certa. Queria ver só "2 itens prontos".

## O que aconteceu
O aviso vermelho "Falta o preço de Brinde, Pudim. Informe o preço de cada item antes de criar o cardápio." continuou em cima da caixa de texto, junto com "2 itens prontos em 1 categoria." e o botão "Adicionar ao cardápio" ativo. Os itens Brinde e Pudim não estavam mais no texto. O aviso só sumiu quando o diálogo fechou depois de adicionar.

## Passos
1. /cardapio, Importar.
2. Em "Colar uma lista ou CSV", colar `Brinde;0;Extras` e `Pudim;0;Extras`. A tela diz "Nenhum item pronto ainda" e "Falta o preço de Brinde, Pudim".
3. Clicar "Adicionar ao cardápio": o aviso vira um alerta vermelho.
4. Trocar o texto por `Suco natural 500 ml;8,00;Bebidas` e `Refrigerante lata;6,00;Bebidas`.

## Evidência
Foto: `.claude/personas-qa/estado/personas/cida/fotos/6451435-k5.png` (alerta vermelho sobre Brinde e Pudim, abaixo "2 itens prontos em 1 categoria").

## Por que isso pesa para mim
Eu acho que ainda errei e não sei se o botão vai funcionar. Pode me fazer desistir da importação.

## Sugestão
Apagar o alerta assim que o texto da lista muda.

## Hipótese técnica
O erro do envio fica guardado no estado do diálogo e só limpa ao fechar. Não é recalculado a cada mudança do texto.
