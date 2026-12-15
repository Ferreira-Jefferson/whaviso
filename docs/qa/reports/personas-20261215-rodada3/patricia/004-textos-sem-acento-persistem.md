---
id: patricia-r3-004
severidade: P2
persona: patricia
fase: Gestão, equipe e isolamento
rota: /clientes
lente: Persona
status: novo
---

## O que eu queria fazer
Usar o painel sem estranhar texto. Nada mais.

## O que aconteceu
Restam textos sem acento que eu vejo na tela ou em mensagens de erro: o título "Enderecos" no cadastro do cliente, a opção "Mes" em Relatórios (Agrupar vendas por) e mensagens da api como "Pedido nao encontrado", "Recurso nao encontrado" e "Loja ativa nao definida". Os demais textos estão acentuados.

## Passos
1. Clientes, abrir um cliente: o título da seção de endereços aparece como "Enderecos".
2. Relatórios, "Agrupar vendas por": a opção "Mes".
3. Abrir `/pedidos/<id de outra loja>`: a api responde "Pedido nao encontrado".

## Evidência
- `ver` (cliente): `heading "Enderecos" [level=3]`.
- `ver` (relatórios): `option "Mes"`.
- `HTTP 404 GET /v1/pedidos/<id> {"error":{"code":"nao_encontrado","message":"Pedido nao encontrado"}}`; `HTTP 403 GET /v1/motoboys-conta ... "Loja ativa nao definida"`.

## Por que isso pesa para mim
Parece produto descuidado para quem vai pagar. Já foi apontado na rodada 1 (patricia-008) e continua.

## Sugestão
Passar um corretor de acentos nas strings do front e nas mensagens da api.

## Hipótese técnica
Strings literais em `frontend/src/modules/clientes` ("Enderecos"), em `relatorios` (rótulo "Mes") e `backend/apps/api` (mensagens de erro de `nao_encontrado`, `proibido`).
