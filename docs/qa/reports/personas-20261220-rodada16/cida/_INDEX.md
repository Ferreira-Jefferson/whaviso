# Cida, rodada 16, fase 2

| id | sev | fase | rota | título |
| --- | --- | --- | --- | --- |
| cida-r16-001 | P1 | 2 | atendente WhatsApp | Loja mista: endereço do bairro Limão (zona por bairro) é barrado como fora da área |

P3:
- Pedido manual: o seletor "Item" só aceita o rótulo completo "Marmita simples (R$ 20,00)", o que confunde quem usa a automação por texto; não afeta a dona.
- Sem o bairro no texto (só "Rua Doutor Zuquim 100" + "São Paulo") o pedido passa com taxa R$ 0,00 e o aviso "Fora da área de entrega: bairro sem zona" no cartão (QC-261220-002). Pode ser só o geocodificador falso.
