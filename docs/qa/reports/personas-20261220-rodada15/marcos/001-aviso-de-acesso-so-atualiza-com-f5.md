---
id: marcos-r15-001
severidade: P2
persona: marcos
fase: 3
rota: /pedidos
lente: Persona
status: novo
---

# Depois que a dona tira o acesso, o menu some mas o aviso continua errado até o F5 (reabre marcos-r14-001)

## O que eu queria fazer
Com o sistema aberto no balcão, eu queria saber logo que a Patrícia me tirou da loja, sem precisar apertar F5.

## O que aconteceu
O menu acompanha o cargo sem F5 (rebaixar para atendente encolhe o menu na próxima ação). Mas na remoção o menu fica vazio e a tela diz "Sem permissão: O seu cargo não dá acesso a esta tela. Peça ao dono da loja." O cabeçalho ainda mostra "Fornada Doceria & Café Loja ativa". O botão "Ir para o painel" volta para /pedidos e mostra a mesma tela. Só depois do F5 aparece "Você não tem mais acesso a esta loja... O dono da loja removeu o seu acesso" com "Criar loja própria".

## Passos
1. Marcos (gerente) com a sessão aberta em /pedidos. Dona, em /equipe, clica "Tirar acesso" no Marcos e confirma.
2. Marcos clica em "Clientes" (e depois em "Ir para o painel").
3. Marcos lê a tela. Depois aperta F5.

## Evidência
- Sem F5: `heading "Sem permissão"`, `Peça ao dono da loja.`, menu só com "Sair". Foto: .claude/personas-qa/estado/personas/marcos/fotos/5489326-removido-r15.png
- Com F5: `Você não tem mais acesso a esta loja`.

## Por que isso pesa para mim
Eu acho que o cargo mudou ou que o sistema quebrou, e ligo para a Patrícia. O aviso de "perdi o acesso" e o caminho para criar loja própria ficam escondidos.

## Sugestão
Quando a api responder que o acesso à loja acabou, mostrar na hora o mesmo aviso do F5 e tirar a loja do cabeçalho.

## Hipótese técnica
A resposta de remoção chega como 403 de permissão e cai na tela SemPermissao, sem refazer a leitura de "minhas lojas" que decide o aviso de acesso removido.
