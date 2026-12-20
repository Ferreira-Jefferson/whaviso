---
id: joana-r11-001
severidade: P3
persona: joana
fase: 2 (atendente)
rota: /conversas
lente: Persona
status: novo
---

## O que eu queria fazer
Três clientes pediram "falar com atendente". Quis saber qual conversa abrir primeiro e qual era de quem.

## O que aconteceu
Os três aparecem na lista como "Cliente sem nome", com a mesma frase ("Você: Tudo bem! Vou te passar para uma pessoa da loja...") e "Em atendimento". Dentro da conversa, o cabeçalho também só diz "Cliente sem nome". Não há final do telefone nem outro sinal para diferenciar. Em Clientes o rótulo é o mesmo, mas lá a lista mostra o final do número (0001, 0002, 0003).

## Passos
1. Simulador: 3 conversas de números diferentes com "falar com atendente", "quero uma pessoa" e "humano".
2. Celular, Joana: Conversas, olhar a lista e abrir uma conversa.

## Evidência
`ver` em /conversas: 3 botões idênticos "C Cliente sem nome 01:33 Você: Tudo bem! ... Em atendimento". Foto: .claude/personas-qa/estado/personas/joana-t13/fotos/1289289-conv2.png

## Por que isso pesa para mim
Na hora do almoço com várias conversas, abro uma ao acaso e não sei quem espera há mais tempo, só pela hora.

## Sugestão
Mostrar o final do número mascarado (como em Clientes) quando não há nome.

## Hipótese técnica
Rótulo da conversa sem nome usa só o texto fixo, sem o final do telefone (correção da leva 14 trocou o código pelo texto fixo).
