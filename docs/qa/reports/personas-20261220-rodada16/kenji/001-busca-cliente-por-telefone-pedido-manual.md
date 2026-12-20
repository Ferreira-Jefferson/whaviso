---
id: kenji-r16-001
severidade: P2
persona: kenji
fase: 2
rota: /pedidos
lente: Persona
status: novo
---

# Novo pedido: buscar cliente por telefone não acha ninguém

1. **O que eu queria fazer**: o cliente ligou e deu o número. Digitei o telefone no campo "Buscar cliente por nome ou telefone" para achar o cadastro dele.
2. **O que aconteceu**: a lista fica vazia, sem mensagem. Pelo nome ("Teo") o mesmo cliente aparece. O campo promete "nome ou telefone".
3. **Passos**:
   1. Pedidos, "Novo pedido".
   2. Digitar `11955550161` (telefone de um cliente já cadastrado) em "Buscar cliente por nome ou telefone".
   3. Digitar "Teo" no mesmo campo e comparar.
4. **Evidência**: `ver` mostra `list` vazia e o erro `HTTP 422 GET /v1/clientes?q=11955550161&limite=6 {"error":{"code":"busca_telefone_use_post","message":"Busca por telefone usa POST /clientes/buscar (o número não pode ir na URL)"}}`. Com "Teo" a lista traz o cliente.
5. **Por que isso pesa para mim**: no balcão e no telefone eu busco pelo número. Sem achar, preencho "Cliente novo" e posso duplicar o cadastro ou perder o histórico e o fiado.
6. **Sugestão**: a busca por telefone funcionar no mesmo campo, ou o campo dizer só "nome".
7. **Hipótese técnica**: `frontend/src/modules/pedidos/api_manual.ts:28` chama `GET /clientes?q=` com o telefone; a api recusa telefone na URL e pede `POST /clientes/buscar`.
