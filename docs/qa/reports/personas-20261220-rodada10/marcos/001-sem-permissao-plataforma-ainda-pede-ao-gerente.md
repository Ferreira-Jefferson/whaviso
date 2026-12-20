---
id: marcos-r10-001
severidade: P3
persona: marcos
fase: 1 (equipe)
rota: /plataforma
lente: Persona
status: novo
---

# A tela Sem permissão de /plataforma ainda manda o gerente pedir "ao dono ou ao gerente"

Reabre marcos-r9-002. A correção da leva 13 não chegou a esta rota.

## O que eu queria fazer
Abri /plataforma por curiosidade. Quero saber a quem pedir acesso, sem ligar para a Patrícia.

## O que aconteceu
A tela mostra "Sem permissão" e o texto "O seu cargo não dá acesso a esta tela. Peça ao dono ou ao gerente da loja." Eu sou o gerente. O botão diz "Ir para o painel", não o destino real (Pedidos). O mesmo texto aparece em /plataforma/acessos-login.

## Passos
1. Entrar como marcos-t10@fornadadoceria.lab.
2. Abrir /plataforma.
3. Ler o texto e o botão.

## Evidência
Foto: .claude/personas-qa/estado/personas/marcos-t10/fotos/5892715-sem-perm-plataforma.png
Trecho do ver: `paragraph: O seu cargo não dá acesso a esta tela. Peça ao dono ou ao gerente da loja.` e `button "Ir para o painel"`.

## Por que isso pesa para mim
Me manda pedir a mim mesmo. O console é da operadora, nem o dono nem o gerente resolvem.

## Sugestão
Em /plataforma, dizer que a tela é só da equipe do Whaviso, sem mandar pedir a ninguém da loja, e levar para Pedidos.

## Hipótese técnica
`RequireOperador` renderiza `<SemPermissao />` sem `papel` nem `destino` (frontend/src/app/guards.tsx:75). A correção 878a6063 só passou o papel na `RotaGuardada` (frontend/src/app/RotaGuardada.tsx:31). Com `papel` indefinido, `textoSemPermissao` cai em "ao dono ou ao gerente" (frontend/src/app/SemPermissao.tsx:21).
