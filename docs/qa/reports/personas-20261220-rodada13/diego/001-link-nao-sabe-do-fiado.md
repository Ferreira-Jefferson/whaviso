---
id: diego-r13-001
severidade: P2
persona: diego
fase: Acerto (fase 3)
rota: /motoboy/<link>
lente: Persona
status: novo
---

# O link do motoboy manda cobrar na porta um pedido que a loja marcou como fiado

## O que eu queria fazer
Saber, pelo link, quanto dinheiro eu cobro de cada cliente e quanto devolvo à loja no fim da corrida.

## O que aconteceu
Com a corrida em rota, a atendente marcou o pedido MC-261220-012 como fiado (R$ 10,00, 10:57). O cartão da corrida da dona passou a dizer "Fiado (paga depois): não cobrar na porta" e o caixa tirou R$ 10,00 do dinheiro a receber (R$ 44,00). O meu link continuou com "Dinheiro, sem troco: cobre R$ 10,00." e "Dinheiro a devolver à loja no fim: R$ 54,00", mesmo depois de recarregar.

## Passos
1. Dona monta e despacha corrida com 009 (dinheiro, R$ 44,00), 011 (Pix) e 012 (dinheiro, R$ 10,00).
2. Link do Diego mostra "devolver R$ 54,00".
3. Outra pessoa da loja marca o 012 como fiado no caixa.
4. Dona: cartão mostra fiado e dinheiro com o motoboy errado só no link. Recarregar o link: continua R$ 54,00.

## Evidência
Árvore do link: `Pedido MC-261220-012 ... Dinheiro, sem troco: cobre R$ 10,00.` e `Dinheiro a devolver à loja no fim: R$ 54,00`. Árvore da dona: `Fiado (paga depois): não cobrar na porta`. Foto do cartão: `.claude/personas-qa/estado/personas/diego/fotos/*-cartao-fiado.png`.

## Por que isso pesa para mim
Eu cobraria R$ 10,00 de um cliente que a dona já deixou pagar depois, e a conta de devolução ficaria R$ 10,00 acima da conta da loja.

## Sugestão
O link deve seguir a forma de pagamento atual do pedido: "Fiado, não cobrar" e a soma a devolver sem esse pedido.

## Hipótese técnica
O endpoint público de motoboy provavelmente decide "dinheiro" pela forma de pagamento do pedido e ignora o fiado marcado depois.
