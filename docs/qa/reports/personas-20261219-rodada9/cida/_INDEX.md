# Cida, rodada 9, fase 1

| id | sev | fase | rota | título |
| --- | --- | --- | --- | --- |
| cida-r9-001 | P1 | Primeiro acesso | /lojas | [Criar loja de conta nova fica em Carregando para sempre](001-lojas-carregando-sem-fim-conta-nova.md) |
| cida-r9-002 | P2 | Deixar a loja pronta | /lojas (Entrega) | [Nova zona fecha sem salvar](002-nova-zona-fecha-sem-salvar.md) |
| cida-r9-003 | P3 | Primeiro acesso | /cardapio, /lojas | Conta nova: GET /v1/conta dá 403 sem_conta e aparece erro no console |

## P3

- cida-r9-003: no primeiro acesso, antes de existir conta, o console mostra `403 GET /v1/conta` (`sem_conta`). A tela não mostra erro.
- cida-r9-004: a tela de Cardápio não tem como ligar um grupo à categoria inteira; só item a item (o vínculo por categoria existe na api).
- cida-r9-006: "Definir horário" nos primeiros passos leva a Lojas, sem abrir a aba Horários.
- cida-r9-005: importação por texto com preço 0 mostra "2 itens prontos" e, ao mesmo tempo, o alerta "Falta o preço".
