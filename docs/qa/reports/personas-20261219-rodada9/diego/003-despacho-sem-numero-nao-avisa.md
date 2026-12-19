---
id: diego-r9-003
severidade: P2
persona: diego
fase: 2 (despacho)
rota: /despacho
lente: Produto
status: novo
---

## O que eu queria fazer

(Como a dona) Despachar a corrida do Diego e ter certeza de que ele foi avisado no WhatsApp.

## O que aconteceu

Numa loja sem número de WhatsApp conectado, "Despachar" funciona (corrida "Em rota", pedidos "saiu para entrega") e a tela só confirma o sucesso. Nenhum aviso entra na fila para o motoboy. A tela não diz que o Diego não foi avisado. O mesmo vale, pelo código do aviso, para motoboy sem telefone. Depois que um número ficou conectado (conversa do simulador), a corrida de 3 pedidos gerou 1 aviso, com status enviado.

## Passos

1. Loja cida-t9 sem número conectado: criar 2 pedidos de WhatsApp, marcar Pronto.
2. Entregas: montar corrida para o Diego e Despachar.
3. Consultar a fila de envios: nenhum aviso para o motoboy. A tela do despacho não mostra nenhum alerta.

## Evidência

- `ver` do despacho após Despachar: "Diego Em rota 2 paradas · saiu às 14:13", sem alerta.
- Tabela `envios` sem linhas com motoboy da loja nessa corrida.

## Por que isso pesa para mim

O Diego fica esperando o aviso e a dona acha que ele já sabe. A corrida atrasa e ninguém vê o motivo.

## Sugestão

Ao despachar, mostrar "Diego ainda não foi avisado no WhatsApp: loja sem número conectado" (ou motoboy sem telefone), com o caminho para o link do motoboy.

## Hipótese técnica

`supabase/migrations/0153_aviso_conversa_e_corrida_unica.sql:91-100` só enfileira se `v_tem_fone` e `v_numero` não forem nulos; o gatilho não devolve nada à api.
