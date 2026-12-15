---
id: cida-r5-002
severidade: P1
persona: cida
fase: Um cliente liga
rota: /despacho
lente: Persona
status: novo
---

# Pedido lançado à mão para a Vila Nova Cachoeirinha não paga nada ao Diego

## O que eu queria fazer
A Dona Lourdes liga, eu lanço a marmita no sistema, o Diego entrega e no fim do dia o sistema me diz quanto devo a ele (R$ 5,00 por entrega na Vila Nova).

## O que aconteceu
No pedido à mão, escolhi o endereço salvo "Rua das Palmeiras, 45 - Vila Nova Cachoeirinha". A taxa do cliente veio certa (R$ 4,00). Em Entregas o cartão diz "Zona: sem zona ... Taxa de entrega: R$ 4,00 Motoboy recebe: R$ 0,00". O mesmo bairro, pedido pelo WhatsApp (simulador), diz "Zona: Vila Nova Cachoeirinha ... Motoboy recebe: R$ 5,00".
Em Motoboys, "Quanto você deve aos motoboys" mostrou Diego com 5 entregas e R$ 10,00. O certo seria R$ 15,00 sem contar o Casa Verde (que deixei sem valor de propósito) e a de fora da área. A tela avisa "3 dessas entregas não têm taxa", mas uma delas é a manual, que tem taxa e zona cadastrada.

## Passos
1. Lojas > Editar > Entrega: zona "Vila Nova Cachoeirinha", taxa R$ 4,00, motoboy R$ 5,00.
2. Pedidos > Novo pedido > Dona Lourdes > Entrega > endereço salvo da Vila Nova > Marmita G > Fiado > Lançar (261215-008). Repeti com Marmita P (261215-009).
3. Mover até Pronto. Abrir Entregas e ler o cartão.
4. Atribuir o 008 ao Diego, Entregue, abrir Motoboys.

## Evidência
- Entregas: `Pedido 261215-009 Pronto Manual Dona Lourdes ... Zona: sem zona Taxa de entrega: R$ 4,00 Motoboy recebe: R$ 0,00`.
- Motoboys: `Diego 5 entregas concluídas R$ 10,00 / 3 dessas entregas não têm taxa`.
- Foto: .claude/personas-qa/estado/personas-rodada5/cida/fotos/1195444-acerto.png

## Por que isso pesa para mim
Eu pagaria menos ao meu sobrinho sem saber. Todo pedido que eu lanço por telefone (muitos, são as clientes antigas) sai com repasse zero.

## Sugestão
Ao lançar à mão, ligar o pedido à zona do bairro (pelo bairro do endereço), igual ao pedido do WhatsApp. Se não achar a zona, avisar na hora de lançar.

## Hipótese técnica
A criação manual do pedido provavelmente grava a taxa digitada sem gravar o id da zona, e o repasse do motoboy vem da zona do pedido.
