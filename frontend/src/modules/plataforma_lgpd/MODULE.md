# Módulo plataforma_lgpd (frontend)

Tela do console para anonimizar um cliente a pedido do titular (helena-r8v-44). Rota `/plataforma/lgpd`, item de menu
"LGPD" (permissão `lgpd:anonimizar`).

- A operadora escolhe a conta e a loja (consulta de metadado de `/plataforma-usuarios`), informa o telefone e o motivo.
  A tela nunca mostra dado do cliente.
- A confirmação avisa que não tem volta. O resultado mostra quantos endereços foram limpos e quantos pedidos ficaram.
- Sem a permissão, a api responde 403 e a tela mostra "Sem permissão".
- Contratos em `@/shared/contracts/_generated/plataforma_lgpd` (gerados do backend).
