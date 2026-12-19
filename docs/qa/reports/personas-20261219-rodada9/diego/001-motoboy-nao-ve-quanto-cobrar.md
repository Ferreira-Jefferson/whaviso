---
id: diego-r9-001
severidade: P2
persona: diego
fase: 2 (despacho, caixa)
rota: /motoboy/<link>
lente: Persona
status: novo
---

## O que eu queria fazer

Eu saio com 3 marmitas e quero saber, de cada uma, quanto cobrar do cliente e quanto dinheiro eu devolvo à Dona Cida no fim.

## O que aconteceu

O link do motoboy e o aviso de WhatsApp da corrida mostram rua, bairro, forma de pagamento e o troco a devolver. Nenhum dos dois mostra o total do pedido. No cartão ("Cartão de crédito na entrega") eu não sei que valor digitar na maquininha. No dinheiro eu só calculo o total de cabeça (troco 50 menos devolva 20). A corrida em andamento também não soma o dinheiro que eu devo entregar à loja.

## Passos

1. Dona (cida-t9): 5 pedidos de WhatsApp, 3 deles em uma corrida do Diego (Pix, dinheiro com troco, cartão), Despachar.
2. Diego abre o link (celular): seção "Corrida em andamento".
3. Confere o aviso `corrida.motoboy` na fila de envios.

## Evidência

- Foto: `.claude/personas-qa/estado/personas/diego-t9/fotos/0510024-link1.png` (a corrida mostra "R$ 5,00" do motoboy, sem total do pedido).
- Link, pedido MC-261219-005: "Rua Verde 90 · Casa Verde / Cartão de crédito na entrega". Total real do pedido: R$ 34,00, ausente.
- Aviso: `pagamento: "...MC-261219-005: Cartão de crédito na entrega"`, sem valor.

## Por que isso pesa para mim

Eu estou na porta do cliente. Sem o valor, ligo para a loja ou cobro errado, e o acerto do caixa no fim do dia não fecha.

## Sugestão

Mostrar, em cada parada, "Cobrar R$ X" (total do pedido, quando não for Pix pago). Somar no topo da corrida "Dinheiro a devolver à loja".

## Hipótese técnica

O contrato público do motoboy e a função da migration 0153 levam só pagamento e troco, não o total do pedido.
