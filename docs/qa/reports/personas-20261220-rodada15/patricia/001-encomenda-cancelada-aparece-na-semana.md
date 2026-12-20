---
id: patricia-r15-001
severidade: P2
persona: patricia
fase: 2
rota: /pedidos
lente: Persona
status: novo
---

# Encomenda cancelada continua na visão "Encomendas da semana", sem marca

1. **O que eu queria fazer**
   Ver as encomendas da semana para saber quantos bolos eu tenho de fazer. Cancelei duas, então eu esperava que sumissem dali.

2. **O que aconteceu**
   Na visão "Encomendas da semana" (semana 21/12 a 27/12), os pedidos FDC-261220-003 (kit festa) e FDC-261220-006 (bolo de 2 kg) aparecem na quinta 24/12 como encomendas normais. O quadro do dia mostra os dois em "Cancelados (2)". O cartão da semana não traz a palavra "Cancelado" e ainda diz "Falta receber R$ 117,00" e "Falta receber R$ 75,00".

3. **Passos**
   1. Criar a encomenda pelo simulador (bolo 2 kg, entrega, 24/12 10:00, sinal de R$ 110,00).
   2. Em /pedidos, clicar "Cancelar FDC-261220-006", ler o aviso do sinal, preencher o motivo e confirmar.
   3. Clicar em "Encomendas da semana" e depois em "Próxima semana".

4. **Evidência**
   Foto `.claude/personas-qa/estado/personas/patricia-r14/fotos/5487199-semana.png`. Trecho do `ver`:
   `button "10:00 · FDC-261220-006 Rita Encomenda R$ 227,00 Sinal R$ 110,00 · Falta receber R$ 117,00"`.

5. **Por que isso pesa para mim**
   Eu planejo a produção pela visão da semana. Uma encomenda cancelada ali me faz assar um bolo que ninguém vai buscar, e o "Falta receber" mostra uma dívida que não existe.

6. **Sugestão**
   Tirar o pedido cancelado da visão da semana, ou mostrá-lo riscado com a etiqueta "Cancelado" e sem o "Falta receber".

7. **Hipótese técnica**
   A consulta da semana provavelmente filtra só por data de entrega e não exclui o estado cancelado.
