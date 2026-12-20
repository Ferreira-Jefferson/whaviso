---
id: marcos-r15-002
severidade: P2
persona: marcos
fase: 3
rota: /llm (Fluxo, mapa)
lente: Persona
status: novo
---

# O mapa do fluxo ainda abre minúsculo, com texto ilegível (reabre marcos-l18-mapa-fluxo, parte do tamanho)

## O que eu queria fazer
Abrir o Fluxo do atendente e ler as etapas no mapa, sem aproximar.

## O que aconteceu
As setas já têm nome em português ("Seta da etapa Saudação para a etapa Escolher categoria, saída Seguir"). Mas o mapa de 7 etapas abre numa linha única pequena, com o texto das etapas em cerca de 5 px. Na primeira abertura a etapa Saudação fica cortada na borda esquerda e Acompanhar pedido na direita. O botão "Fit View" encaixa tudo, mas o tamanho continua ilegível. A área do mapa fica em branco acima e abaixo da linha.

## Passos
1. Marcos, em Atendente, clica em "Fluxo" e abre "Fluxo de domingo".
2. Mapa do fluxo aparece. Tirar foto.
3. Clicar em "Fit View" e tirar foto de novo.

## Evidência
Fotos: .claude/personas-qa/estado/personas/marcos/fotos/5352901-mapa-r15b.png e 5370071-mapa-r15c.png.

## Por que isso pesa para mim
Não consigo ler o fluxo de relance. Tenho que dar zoom nas etapas para saber o que cada uma faz.

## Sugestão
Abrir o mapa com zoom em que o texto seja legível (rolagem horizontal, ou dispor em duas fileiras), e usar a altura que sobra.

## Hipótese técnica
O fitView do React Flow cabe 7 nós em uma linha na largura do painel. Falta zoom mínimo ou layout em grade.
