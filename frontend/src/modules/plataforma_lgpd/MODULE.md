# Módulo plataforma_lgpd (frontend)

Tela do console para anonimizar um cliente a pedido do titular (helena-r8v-44). Rota `/plataforma/lgpd`, item de menu
"LGPD" (permissão `lgpd:anonimizar`).

- A operadora informa só o telefone e o motivo (decisão 16). A api anonimiza o titular em todas as lojas onde o
  hash do telefone existe. A tela nunca mostra dado do cliente.
- A confirmação avisa que não tem volta. O resultado mostra em quantas lojas, quantos endereços foram limpos e
  quantos pedidos ficaram.
- Sem a permissão, a tela mostra "Acesso restrito" e a api responde 403.
- Contratos em `@/shared/contracts/_generated/plataforma_lgpd` (gerados do backend).
