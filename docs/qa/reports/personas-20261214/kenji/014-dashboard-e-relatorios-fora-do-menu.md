---
id: kenji-014
severidade: P2
persona: kenji
fase: 8 Fechamento
rota: menu lateral
lente: Persona
status: novo
---

## O que eu queria fazer

Abrir os números do dia e os relatórios pelo menu.

## O que aconteceu

O menu tem Operação, Cardápio e estoque, Clientes e marketing, Financeiro e Configuração. Não há grupo de análise: Dashboard e Relatórios não aparecem. As rotas existem (/dashboard e /relatorios, definidas em `frontend/src/app/rotas.ts` com grupo `analise`) e abrem se eu digitar o endereço. Só achei porque procurei no código. Quem não sabe o endereço nunca vê os números.

## Passos

1. Entrar como dono com 2 lojas e olhar o menu lateral.
2. Digitar /dashboard na barra de endereço: abre.

## Evidência

Foto do menu: .claude/personas-qa/estado/personas-rodada1/kenji/fotos/3735609-dash-vo.png.

## Por que isso pesa para mim

Sem o link, o fechamento do dia parece não existir.

## Sugestão

Mostrar o grupo Análise no menu, ou explicar por que está oculto.

## Hipótese técnica

O grupo `analise` não entra na lista de grupos do AppShell, ou a permissão filtra os dois itens.

