---
id: diego-r9-002
severidade: P2
persona: diego
fase: 2 (despacho)
rota: /motoboys (Editar, Link do motoboy)
lente: Produto
status: novo
---

## O que eu queria fazer

(Como a dona) Entender o que o Diego vai ver no link antes de mandar para ele.

## O que aconteceu

O texto da tela diz: "O motoboy abre pelo celular e vê as entregas da semana e o acerto, sem senha. Ele não vê telefone nem endereço do cliente." Depois da correção do diego-r8v-36 o link mostra a rua, o número e o bairro da corrida em andamento (e o troco). O telefone continua oculto. A frase sobre endereço ficou falsa.

## Passos

1. Dona > Motoboys > Editar (Diego) > Link do motoboy: ler o texto.
2. Abrir o link gerado: a "Corrida em andamento" traz "Rua das Flores 55 · Limão".

## Evidência

- `ver` de /motoboys: `paragraph: O motoboy abre pelo celular e vê as entregas da semana e o acerto, sem senha. Ele não vê telefone nem endereço do cliente.`
- Foto: `.claude/personas-qa/estado/personas/diego-t9/fotos/0510024-link1.png`.

## Por que isso pesa para mim

A dona acha que o endereço está protegido, mas ele vai pelo link. Uma promessa errada de privacidade pesa mais que a falta de uma tela.

## Sugestão

Trocar o texto por: "Ele vê rua, bairro, pagamento e troco da corrida em andamento. Não vê telefone nem nome do cliente."

## Hipótese técnica

Texto fixo do componente do link do motoboy (LinkMotoboy), não atualizado na leva 11.
