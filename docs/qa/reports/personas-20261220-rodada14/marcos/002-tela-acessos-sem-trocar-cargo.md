---
id: marcos-r14-002
severidade: P2
persona: marcos
fase: Fase 3 (fim)
rota: /acessos
lente: Produto
status: novo
---

# Não existe como rebaixar um cargo pela tela, só "Tirar acesso"

1. **O que eu queria fazer**: pedir à dona para passar uma pessoa de gerente para atendente, ou eu mesmo passar o apoio de atendente para financeiro, sem apagar e convidar de novo.
2. **O que aconteceu**: em /acessos, tanto como gerente quanto como dona, cada pessoa só tem o botão "Tirar acesso". A tela Pessoas > Cargos lista só cargos de escala (Motoboy, Garçom...), sem relação com o acesso. A api aceita a troca (PATCH `/conta/membros/:id` com `papel`, respondeu 200 para a dona), mas nenhuma tela chama essa rota.
3. **Passos**: 1. Abrir /acessos como dona. 2. Procurar na linha de marcos@ algo além de "Tirar acesso". 3. Abrir /pessoas e a aba Cargos.
4. **Evidência**: `ver` de /acessos (linha: "Gerente Fornada Doceria & Café", botão "Tirar acesso"). Sonda PATCH com papel atendente devolveu HTTP 200.
5. **Por que isso pesa para mim**: a ficha manda pedir rebaixamento à dona. Hoje ela só pode remover e convidar de novo, e a pessoa perde o acesso no meio.
6. **Sugestão**: um seletor de cargo na linha de cada pessoa em /acessos, com confirmação.
7. **Hipótese técnica**: `frontend/src/modules/equipe/pages/Equipe.tsx:118` só envia `{ ativo }` no PATCH.
