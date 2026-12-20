# Cida, rodada 15, fase 2 (pedidos)

| id | sev | fase | rota | título |
| --- | --- | --- | --- | --- |
| cida-r15-001 | P1 | pedido_whatsapp | /pedidos | Loja mista: o atendente não barra endereço fora do raio (reabre cida-l11-mista-area) |
| cida-r15-002 | P2 | pedido_whatsapp | /conversas | Cliente que já recebeu não consegue pedir de novo até a dona encerrar a conversa |

P3 (sem arquivo):
- cida-l18-rotulo-automacao reaberto: o aviso de status ("O pedido ... está em preparo. Falta pouco.") continua sem o rótulo "Automação" na conversa; as outras mensagens da loja têm.
- Contagem de `geocodificador.chamada`: sem prova. O laboratório roda com LOG_LEVEL=warn e a linha é info.
