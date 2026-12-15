---
id: kenji-005
severidade: P2
persona: kenji
fase: 3 Configurar as duas
rota: /cardapio
lente: Persona
status: novo
---

## O que eu queria fazer

1. Reaproveitar Coca-Cola lata (R$ 7,00) e Água (R$ 5,00), que são iguais nas duas lojas, sem cadastrar duas vezes.
2. Deixar a Feijoada individual só no sábado.

## O que aconteceu

1. Cada loja tem o cardápio inteiro separado. Não há "copiar item", "copiar categoria" nem "usar o cardápio da outra loja". O botão Importar só aceita foto ou PDF. Digitei as bebidas duas vezes (e todo o resto).
2. O item não tem campo de dia ou horário. Só há o liga/desliga manual, que eu teria de lembrar toda sexta e sábado.

## Passos

1. Cardápio da Vó Lurdes e do sushi: criar categorias Pratos e Bebidas e 6 itens em cada.
2. Abrir Editar item da Feijoada: campos Nome, Descrição, Preço, Categoria, Sugerir.
3. Abrir Importar: só foto ou PDF.

## Evidência

- `ver` de Editar item (sem dia da semana). Foto do Importar: `.claude/personas-qa/estado/personas-rodada1/kenji/fotos/5438539-importar.png`.

## Por que isso pesa para mim

Com duas lojas, cada mudança de preço de bebida vira dois cadastros e dois erros possíveis. A feijoada de sábado vai ser vendida na quarta se eu esquecer o interruptor.

## Sugestão

- Botão "Copiar para outra loja" em item e em categoria (com os grupos de opções junto).
- Campo "Disponível em" no item: dias da semana e faixa de horário.

## Hipótese técnica

Cardápio é por `loja_id`. `ItemDialog.tsx` não tem campos de disponibilidade.
