---
id: tania-r15-001
severidade: P2
persona: tania
fase: 3 (acerto_motoboy)
rota: /contas-a-pagar (Acerto de motoboys) e /acerto-motoboy
lente: Persona
status: novo
---

# Acerto do motoboy mostra R$ 5,00 a pagar, mas Contas a pagar fecha em R$ 0,00

## O que eu queria fazer
Pagar tudo o que devo ao Bruno e ver o total zerar. Quero confiar que, pago o acerto, não sobra nada escondido.

## O que aconteceu
Depois de pagar o acerto do Bruno na Vó Lurdes, a tela Acerto do motoboy mostra "1 entrega a pagar (3 já pagas) R$ 5,00" (Kenji Sushi Bar R$ 5,00). Em Contas a pagar > Acerto de motoboys > Todas as lojas, o cartão diz "Total a pagar nas lojas R$ 0,00" e "3 entregas em 2 lojas, R$ 0,00 de R$ 13,00 no período". A entrega KSB-261220-005 (R$ 5,00) só aparece quando mudo o "Até" para 21/12/2026: então vira "R$ 5,00 de R$ 18,00 no período", 4 entregas. Nada na tela explica que a entrega caiu no dia seguinte.

## Passos
1. Dono (kenji-t12): pedidos de entrega KSB-261220-005 (Kenji) e TVL-261220-002 (Vó), Bruno, marcados Entregue.
2. Tânia, Acerto do motoboy, Hoje: Bruno 3 entregas a pagar (1 já paga) R$ 13,00 (Kenji 5, Vó 8).
3. Contas a pagar > Acerto de motoboys > Todas as lojas (01/12 a 20/12): R$ 8,00 de R$ 13,00 (só 3 entregas).
4. Vó Lurdes, Esta loja, Marcar como pago, Confirmar pagamento.
5. Acerto do motoboy: R$ 5,00. Contas a pagar, Todas as lojas: R$ 0,00 de R$ 13,00.
6. Mudar "Até" para 21/12/2026: R$ 5,00 de R$ 18,00, 4 entregas.

## Evidência
Fotos em `.claude/personas-qa/estado/personas/tania-t12/fotos/` (5199527-acerto-hoje.png e 5246698-acerto-todas.png). Trecho: "Total a pagar nas lojas R$ 0,00" contra "Total a pagar: R$ 5,00".

## Por que isso pesa para mim
Duas telas do mesmo dinheiro dão números diferentes no mesmo dia. Se eu pagar pelo período padrão de Contas a pagar, esqueço R$ 5,00 do motoboy e ele cobra depois.

## Sugestão
Em Contas a pagar, avisar "Há R$ 5,00 em entregas depois deste período (a partir de 21/12/2026)" com um atalho para estender o "Até". Ou, no Acerto do motoboy, dizer "entra no próximo acerto, a partir de 21/12".

## Hipótese técnica
Entrega concluída num dia coberto por acerto pago vai para o dia seguinte ao fim do último período pago: `backend/apps/api/src/modules/contas_pagar/repo_escrita.ts:187-215` (`materializarEntregasDeAcertoPago`). O período padrão da tela termina hoje, então fica de fora.
