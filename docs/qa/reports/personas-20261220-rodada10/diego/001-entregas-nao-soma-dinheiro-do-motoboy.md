---
id: diego-r10-001
severidade: P3
persona: diego
fase: 2 (despacho)
rota: /despacho
lente: Persona
status: novo
---

## O que eu queria fazer

(Como a dona) Saber quanto dinheiro está com o Diego na rua, para conferir quando ele voltar.

## O que aconteceu

O link do Diego mostra "Dinheiro a devolver à loja no fim: R$ 74,00". Na tela de Entregas da dona, a corrida mostra o "Total" de cada parada e "Motoboy recebe R$ 15,00", mas não soma o dinheiro que o motoboy deve devolver.

## Passos

1. Corrida do Diego com 3 pedidos (dinheiro com troco, dinheiro sem troco, Pix), Despachar.
2. Dona abre Entregas: o cartão da corrida lista as paradas e o total de cada uma, sem a soma.
3. Diego abre o link: a soma aparece.

## Evidência

- Link do Diego: "Dinheiro a devolver à loja no fim: R$ 74,00".
- `ver` de /despacho, corrida Em rota: "Motoboy recebe R$ 15,00" e três linhas "Total R$ 30,00 / R$ 44,00 / R$ 24,00", sem soma de dinheiro.

## Por que isso pesa para mim

A dona confere o dinheiro parada a parada, de cabeça. O Diego e ela podem chegar a números diferentes no fim da corrida.

## Sugestão

Mostrar no cartão da corrida "Dinheiro com o motoboy: R$ 74,00", com o mesmo cálculo do link.
