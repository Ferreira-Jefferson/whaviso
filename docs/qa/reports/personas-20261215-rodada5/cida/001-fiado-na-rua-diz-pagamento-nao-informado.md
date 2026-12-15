---
id: cida-r5-001
severidade: P2
persona: cida
fase: Almoço de terça
rota: /despacho
lente: Persona
status: novo
---

# Pedido fiado sai "Pagamento não informado" na seção "Na rua"

## O que eu queria fazer
Lançar a marmita da Dona Lourdes no fiado, mandar o Diego e, olhando "Na rua", saber que ela vai pagar depois.

## O que aconteceu
Lancei o pedido à mão com "Fiado (paga depois)". Em Entregas, na seção "Na rua", o cartão diz "Com Diego" e "Pagamento não informado". O pedido de dinheiro mostra "Dinheiro, troco para...", e o de Pix mostra "Pix". Só o fiado fica sem forma.

## Passos
1. Pedidos > Novo pedido > Dona Lourdes, entrega, Marmita G, pagamento "Fiado (paga depois)", Lançar pedido (261215-008).
2. Mover até Pronto. Em Entregas, escolher Diego, Atribuir, Saiu para entrega.
3. Ver a seção "Na rua".

## Evidência
- ver: `Pedido 261215-008 Na rua Manual Dona Lourdes ... R$ 31,00 / Com Diego / Pagamento não informado`.
- Foto: .claude/personas-qa/estado/personas-rodada5/cida/fotos/1105261-fiadonarua.png

## Por que isso pesa para mim
O Diego pode achar que tem de cobrar o cliente na porta. "Não informado" parece erro meu.

## Sugestão
Mostrar "Fiado (paga depois): não cobrar na porta".

## Hipótese técnica
O texto de pagamento da seção "Na rua" provavelmente não trata a forma "fiado".
