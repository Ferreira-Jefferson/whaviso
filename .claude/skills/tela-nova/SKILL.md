---
name: tela-nova
description: Roteiro obrigatório para criar ou mudar tela, componente, janela ou layout do frontend do whaviso, com a biblioteca única de shared/ui. Use sempre que o pedido tocar em algo visível em frontend/src (tela nova, ajuste visual, formulário, tabela, painel, quadro, responsivo, toque), mesmo sem o usuário citar design ou biblioteca.
---

# Criar ou mudar uma tela do whaviso

O whaviso tem uma biblioteca única. Reconheça o padrão que existe e use esse padrão. Não invente layout, cor nem componente.

1. Leia `frontend/GUIA-UI.md` inteiro.
2. Consulte o Modern Web Guidance: skill `modern-web-guidance:modern-web-guidance`. Busque cada padrão da tarefa (ex.: `confirmation modal dialog`, `responsive data table`).
3. Procure a peça no índice do guia. Abra o arquivo da peça para ver as props.
4. Falta uma peça? Não monte a peça na tela. Siga "Para criar uma peça", na seção 1 do guia. A peça nasce em `shared/ui`, antes da tela.
5. Monte a tela a partir do modelo mais parecido (seção 5). Trate carregando, erro, vazio e conteúdo.
6. Meça com `npm run kit:medir -- <modulo> --detalhe`, dentro de `frontend/`. Zere as infrações do que você mudou: a trava está ligada e o `npm run lint` reprova o que sobrar.
7. Confira a tela em 390, 820 e 1440 px. Olhe os prints.
8. Rode `npm run kit:indice -- --conferir`, lint, typecheck e os testes do módulo.

## A trava do lint

- Ela barra: elemento cru (botão, campo, janela, tabela), imitação e cópia de peça, cor fora dos tokens e medida arbitrária.
- Ela não vê: CSS puro, o código de `shared/ui`, classe concatenada, `div` com `onClick`, cópia com outro nome e layout diferente. Confira esses casos você mesmo.
- Não use `eslint-disable` para a trava: sem nome de regra, o lint reprova. Exceção: comentário `kit-excecao: <motivo>` na linha ou na linha de cima, só nos casos da seção 9 do guia. Relate cada exceção.

O catálogo com cada peça funcionando fica em `/_kit`, com `npm run dev`.

Se o pedido exigir um visual diferente do padrão, não improvise. Mostre a proposta ao usuário e espere a decisão.
