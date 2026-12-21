---
id: marcos-r18-001
severidade: P3
persona: marcos
fase: 3
rota: /llm (Fluxo, Mapa do fluxo)
lente: Persona
status: novo
---

# Mapa do fluxo: rótulos de seta ainda cortados (reabre marcos-r17-001)

## O que eu queria fazer
Abrir o mapa do "Fluxo de domingo" e ler as saídas e as setas sem dar zoom.

## O que aconteceu
As saídas dentro dos cartões agora se leem bem (16px). Mas, no zoom inicial, vários rótulos de seta continuam cortados ou sobrepostos: "rar pedid" (era "Alterar pedido", atrás do cartão Endereço de entrega), "onar ma" (Adicionar mais, cortado na borda direita), "epetir" (Repetir, atrás do cartão), "Seguir" sobreposto a "Repetir" entre Escolher categoria e Montar pedido. O "Seguir" da seta de volta, à direita, lê inteiro.

## Passos
1. Entrar como Marcos, menu Atendente, aba Fluxo.
2. Abrir "Fluxo de domingo", ficar em "Mapa do fluxo", sem zoom.
3. Olhar os vãos entre os cartões.

## Evidência
Foto: .claude/personas-qa/estado/personas/marcos/fotos/6655830-mapa-r18b.png (antes: 2396268-mapa-r17.png).

## Por que isso pesa para mim
Não consigo ler para onde cada saída leva sem arrastar ou dar zoom. Não impede o uso (a lista de etapas cobre).

## Sugestão
Dar mais largura ao vão entre colunas, ou pôr os rótulos de seta de volta e de repetir sobre fundo opaco, acima dos cartões.

## Hipótese técnica
Vão de 56px é apertado para rótulos em 16px (EdgeFluxo).
