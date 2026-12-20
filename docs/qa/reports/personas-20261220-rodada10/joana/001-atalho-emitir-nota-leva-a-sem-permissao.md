---
id: joana-r10-001
severidade: P2
persona: joana
fase: 2 (pedido_whatsapp)
rota: /pedidos
lente: Persona
status: novo
---

## O que eu queria fazer
Abri o detalhe de um pedido para ver o endereço e o total. Vi "Emitir nota deste pedido" e toquei, para ver o que era.

## O que aconteceu
O link leva a /fiscal, que mostra "Sem permissão. O seu cargo não dá acesso a esta tela." A atendente não tem Fiscal no menu, mas o detalhe do pedido oferece o atalho.

## Passos
1. Entrar como joana-t11 (celular), abrir /pedidos com um pedido novo.
2. Tocar em "Ver detalhes do pedido ...".
3. Na seção "Nota fiscal", tocar em "Emitir nota deste pedido".

## Evidência
`ver` depois do toque: URL /fiscal, heading "Sem permissão", botão "Ir para Pedidos".

## Por que isso pesa para mim
No meio do almoço eu toco, perco o lugar e volto. O texto da seção ainda me convida a informar CPF na nota, algo que eu não posso fazer.

## Sugestão
Esconder a seção "Nota fiscal" e o link para quem não tem acesso ao Fiscal.

## Hipótese técnica
O detalhe do pedido mostra o link sem checar a permissão de fiscal (mesmo padrão dos achados l11 de Cancelar).
