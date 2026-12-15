---
id: patricia-r3-001
severidade: P1
persona: patricia
fase: Cardápio, opções e motoboys
rota: /motoboys
lente: Persona
status: novo
---

## O que eu queria fazer
Cadastrar o Rafael, meu entregador de aplicativo. Abri a tela de Motoboys pelo endereço e cliquei em "Novo motoboy".

## O que aconteceu
Preenchi nome e telefone e cliquei em "Cadastrar". A tela respondeu "Escolha a loja onde o motoboy atende.", mas o formulário não tem campo de loja. Não há como corrigir. Recarregar a página (F5) ou abrir /motoboys direto repete o erro. Se eu entro pelo menu (Pedidos, depois Configuração, Motoboys), funciona e o cadastro entra.

## Passos
1. `ir /motoboys` (ou `recarregar` estando em /motoboys).
2. `clicar "Novo motoboy"`, `preencher Nome "Rafael Entregas (app)"`, `preencher 'role=textbox[name="Telefone"]' "11988771001"`.
3. `clicar Cadastrar`.

## Evidência
- Foto: `.claude/personas-qa/estado/personas-rodada3/patricia/fotos/1687340-motoboy.png` (aviso vermelho sem campo de loja).
- No `ver` ao carregar a página: `HTTP 403 GET /v1/motoboys-conta {"error":{"code":"proibido","message":"Loja ativa nao definida"}}`.
- A mesma chamada com a loja informada (`sonda-api GET /motoboys-conta --loja <id>`) dá 200 e traz a minha loja com `pode_gerir: true`.
- A mensagem da api também vem sem acento ("nao").

## Por que isso pesa para mim
Tenho uma loja só e nunca vou ver um campo "Loja". Fico presa num erro que não sei resolver e acho que o sistema está quebrado. Quem salva o link da tela e abre no dia seguinte cai nisso.

## Sugestão
Com uma loja só, escolher a loja sozinho. Se a lista de lojas falhar ao carregar, tentar de novo e mostrar um aviso claro, nunca um erro sobre um campo que não existe.

## Hipótese técnica
`frontend/src/modules/motoboys_conta/pages/MotoboysConta.tsx:26` monta `lojasGerenciaveis` com a resposta de `/motoboys-conta`. Na carga direta a chamada sai antes de a loja ativa estar no cabeçalho e dá 403. A lista fica vazia. `MotoboyDialog.tsx:68` então recusa com `lojaId` vazio e o campo só aparece com `lojas.length > 1` (linha ~85).
