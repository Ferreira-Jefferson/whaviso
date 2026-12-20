---
id: cida-r11-004
severidade: P3
persona: cida
fase: Criar a conta
rota: /plataforma
lente: QA
status: novo
---

## O que eu queria fazer
Voltar para a minha loja depois de abrir /plataforma sem querer.

## O que aconteceu
O texto novo está certo ("Esta área é da equipe da plataforma Whaviso") e o botão leva a /pedidos. Na árvore, porém, o botão fica dentro de um link: dois alvos com o mesmo nome ("link" e "button" "Ir para o painel da loja"). Um leitor de tela lê duas vezes e o Tab para duas vezes.

## Passos
1. Como dona, abrir /plataforma/painel.
2. `ver`: `link "Ir para o painel da loja"` contendo `button "Ir para o painel da loja"`.
3. `clicar "Ir para o painel da loja"`: aviso "2 alvos batem".

## Evidência
Trecho do `ver` na etapa 2. Foto: `.claude/personas-qa/estado/personas/cida/fotos/1271687-plataforma.png`.

## Por que isso pesa para mim
Pouco para mim hoje. Um botão dentro de link é HTML inválido e atrapalha quem usa leitor de tela.

## Sugestão
Usar só o link com aparência de botão.

## Hipótese técnica
`frontend/src/app/SemPermissao.tsx:36`: `<Button>` dentro de `<Link>`.
