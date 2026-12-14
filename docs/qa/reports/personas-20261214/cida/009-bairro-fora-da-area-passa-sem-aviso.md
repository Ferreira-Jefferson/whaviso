---
id: cida-009
severidade: P1
persona: cida
fase: Almoço de terça
rota: /pedidos, /despacho
lente: Persona
status: novo
---

## O que eu queria fazer

Um cliente do bairro Santana pediu entrega. Eu só entrego em 3 bairros. Eu queria que o sistema me avisasse e eu dissesse "não entrego aí" ou cobrasse outra taxa.

## O que aconteceu

O pedido entrou normal em "Novo", como "Entrega", total R$ 18,00 (só a marmita, taxa de entrega R$ 0,00). Nenhum aviso de "fora da área". Eu avancei para "Em preparo". Em "Despacho" ele apareceu entre os prontos com "Zona: sem zona, Motoboy recebe: R$ 0,00", e deixou atribuir ao Diego do mesmo jeito. O Diego sairia sem ganhar nada e o cliente ganharia frete grátis.

## Passos

1. Simulador: pedido de entrega com `--bairro Santana` (a loja só tem Vila Nova Cachoeirinha, Limão e Casa Verde). O simulador avisou no terminal "bairro Santana não tem zona cadastrada (taxa 0; fora da área?)".
2. Em "Pedidos", ver o cartão do pedido 261214-004.
3. Em "Despacho", atribuir ao Diego.

## Evidência

- Despacho: `Pedido 261214-004 Em preparo Rua Santana, 40 · Santana R$ 18,00` e `Zona: sem zona Motoboy recebe: R$ 0,00`.
- Cartão em Pedidos: `Entrega 1 item WhatsApp R$ 18,00`, sem selo "fora da área".

## Por que isso pesa para mim

Eu perco dinheiro (frete de graça) e o Diego trabalha sem receber. Eu só ia perceber depois.

## Sugestão

Selo vermelho "Fora da área de entrega" no cartão. Bloquear "Mover" e "Atribuir" até eu escolher: recusar o pedido, cobrar uma taxa manual ou cadastrar o bairro.

## Hipótese técnica

A api aceita pedido de entrega sem zona com taxa 0 (o simulador usa o montador real do pedido). A criação pelo canal WhatsApp real pode validar a área; vale conferir `backend/apps/api/src/modules/pedidos`.
