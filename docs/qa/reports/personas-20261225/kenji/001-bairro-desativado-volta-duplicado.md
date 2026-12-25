---
id: kenji-001
severidade: P1
persona: kenji
fase: reaproveitar cadastro entre lojas
rota: /lojas?editar=entrega
lente: Persona
status: novo
---

# Bairro que desativei volta ativo e duplicado ao trazer de novo

1. **O que eu queria fazer:** parar de entregar em Jardim Paulista só na Kenji Centro e, depois, trazer as novidades do Sushi Bar.
2. **O que aconteceu:** a segunda cópia criou outra zona Jardim Paulista, ativa, ao lado da que eu tinha desativado. A janela prometia "O que Kenji Centro já tem fica como está."
3. **Passos:**
   1. Na Kenji Centro, trazer tudo do Kenji Sushi Bar (3 áreas).
   2. Desativar a zona Jardim Paulista. Ficam 2 ativas.
   3. Trazer tudo do Kenji Sushi Bar de novo.
   4. Abrir Entrega e escolher "Todas".
4. **Evidência:** resultado "1 área trazida. 2 já existiam aqui e ficaram como estavam."; depois, "Zonas cadastradas 4", "3 ativas, 1 desativada", com Jardim Paulista duas vezes. Fotos (pasta temporária do laboratório, `lab-estado/personas/kenji/fotos/`): `3687583-zona-duplicada.png`. Item, funcionário e motoboy desligados não voltaram.
5. **Por que isso pesa para mim:** a loja volta a aceitar pedido em um bairro que eu cortei, sem eu perceber.
6. **Sugestão:** zona desativada na loja também conta como "já existe". Avisar "1 está desativada aqui e continuou assim".
7. **Hipótese técnica:** `backend/apps/api/src/modules/zonas_entrega/service.ts:168` compara só com `listarAtivas` do destino. Em `pessoas/service_trazer.ts:23`, o arquivado já conta como existente.
