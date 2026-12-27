# Continuar: Novo pedido e cadastro do cardápio

Situação em 26/12/2026. Este arquivo leva o trabalho para outro computador: o que foi decidido, qual tela mostra cada decisão, o que falta fazer e um prompt pronto.

O repositório é público. Não escreva aqui nome de cliente, venda, taxa de loja, telefone nem identificador de loja.

## Prompt para colar no outro computador

```text
Vamos continuar o cadastro do cardápio do whaviso.

Leia primeiro, nesta ordem:
1. CLAUDE.md
2. docs/pivot/CONTINUAR-cadastro-cardapio.md (decisões, telas e pendências)
3. backend/apps/api/src/modules/cardapio/MODULE.md
4. frontend/GUIA-UI.md, antes de mexer em qualquer tela

Regras deste trabalho:
- Responda em português simples e curto.
- Decisão de tela se toma vendo tela que dá para clicar, nunca só por texto.
- Não pergunte o que já está decidido no documento.
- Não reabra ideia recusada.
- Confira para qual banco o backend/.env aponta antes de gravar qualquer coisa. Ele pode ser o de produção.
- Migration no banco da nuvem e envio para a main: só com o meu ok.

Situação: o Novo pedido (tela 7B) está pronto na development. O desenho das categorias (16A) e do preenchimento de preço (18B) está escolhido. Falta eu escolher entre 20A, 20B e 20C.

Comece assim:
1. Abra as telas 20A, 20B e 20C para mim, pelo artefato ou por docs/pivot/mocks/cadastro-cardapio.
2. Pergunte qual ficou, se eu ainda não tiver dito. A recomendada é a 20A.
3. Ajuste a escolhida até eu aprovar.
4. Depois da aprovação, apresente o plano da migration e da implementação antes de escrever código.
```

## Onde estão as telas

- **Artefato, com todas as rodadas:** <https://claude.ai/artifact/Qx8y6RQCrLvRZyMnALex88>. É privado: abra com a mesma conta que o criou. As páginas seguem da mais nova para a mais antiga.
- **Cópia das telas que valem:** pasta [mocks/cadastro-cardapio](mocks/cadastro-cardapio/). Funciona sem o artefato:

```bash
node docs/pivot/mocks/cadastro-cardapio/servir.mjs
```

Depois abra <http://127.0.0.1:5285>. As telas usam dados de exemplo e não gravam nada.

Todas as rodadas, para achar qualquer tela citada:

| Página no artefato | Telas | Resultado |
| --- | --- | --- |
| Cadastro dentro da categoria | 20A, 20B, 20C | **Escolha pendente** |
| Produto e categorias (19) | 19A, 19B, 19C | Recusadas |
| Preços: escolhida 18B | 18A, 18B, 18C | 18B |
| Produto: escolhida 17B | 17A, 17B, 17C | 17B, que virou a 18B |
| Categorias: escolhida 16A | 16A, 16B, 16C | 16A |
| Árvore: só em alguns | 15A, 15B, 15C | 15A, que virou a 16A |
| Árvore: mais limpa | 14A, 14B, 14C | 14C |
| Árvore: o + no nome | 13 | Base da 14 |
| Árvore: criar dentro | 12A, 12B, 12C, 12D | 12D |
| Árvore: 3 primeiras | 11A, 11B, 11C | 11C |
| Categorias encadeadas | 10 (hipóteses), 10A a 10E | Direção da 10E |
| Categorias: 5 primeiras | 9A a 9E | Não resolveram o encadeamento |
| Cadastro: 5 opções | 8A a 8E | Assunto dividido: categorias primeiro |
| Pedido: variações da 6C | 7A, 7B, 7C | 7B |
| Ideias anteriores | Primeiras telas de pedido e de cadastro | Descartadas |

## O que está decidido

| Assunto | Tela | Página no artefato | Situação |
| --- | --- | --- | --- |
| Novo pedido | [7B](mocks/cadastro-cardapio/Versao7B.dc.html) | "Pedido: variações da 6C" | Implementado na `development`. Não está em produção |
| Criar e ligar categorias | [16A](mocks/cadastro-cardapio/Arvore16A.dc.html) | "Categorias: escolhida 16A" | Desenho aprovado. Não implementado |
| Preencher preço | [18B](mocks/cadastro-cardapio/Produto18B.dc.html) | "Preços: escolhida 18B" | Desenho aprovado. Não implementado |
| Cadastrar vários produtos na categoria | [20A](mocks/cadastro-cardapio/Produto20A.dc.html), [20B](mocks/cadastro-cardapio/Produto20B.dc.html), [20C](mocks/cadastro-cardapio/Produto20C.dc.html) | "Cadastro dentro da categoria" | **Escolha pendente** |

### Novo pedido (7B)

- A pessoa escreve o nome do prato. O sistema acha a categoria. O tamanho já vem na busca.
- Guarnições, adicionais e observação abrem dentro do item, sempre nesta ordem.
- Passar do máximo de guarnições não bloqueia. A escolha extra fica com borda amarelada.
- As guarnições recolhem quando completam. O símbolo + só aparece se houver opção escondida.
- "+ Adicionais" é um botão branco com texto verde.
- Observação é um botão. O campo só abre no toque.
- Item recolhido: resumo em tópicos, com um traço embaixo.
- Nome, tamanho, Editar e lixeira ficam em cima. Quantidade e valor ficam embaixo. A edição termina em Concluir.
- A lixeira tem borda e fundo no vermelho do sistema.
- "Igual à anterior" fica ao lado do título de cada parte e repete só aquela parte.
- O que está indisponível não aparece, nem em aviso.
- Só a taxa do endereço escolhido aparece, e dá para editar.
- O telefone do cliente aparece inteiro para dono e gerente.

Commits: `3d7af3e0` (a loja pode passar do máximo do grupo), `a543b3db` (peças de tela) e `6e4bfe32` (a tela).

### Categorias (16A)

- Existe um conceito só: a categoria é um nome com itens dentro. Exemplo: Tamanho tem P, M e G.
- Uma categoria pode ou não puxar outra. Cada loja organiza do seu jeito.
- Quem puxa a próxima é o item. Exemplo: Redonda e Quadrada abrem Tamanho P, M, G. Retangular abre Tamanho 1, 2, 3.
- O nível de cima diz a que a categoria pertence. Por isso podem existir duas chamadas Tamanho.
- A tela mostra uma árvore com fios, só com os nomes. O detalhe abre no toque, um por vez.
- O + fica no nome da categoria e em cada item.
- Para ligar a alguns itens: marque os itens uma vez e depois escolha "Criar nova" ou "Usar uma pronta".
- A categoria criada na árvore vai para a lista ao lado e pode ser usada em outros lugares.
- O desenho precisa servir para poucas e para muitas categorias.

### Preço (18B)

- Uma parte por vez, em abas. Uma linha por produto.

### Produtos (20, pendente)

- Categoria não é produto. Parmegiana de frango é um produto. Marmitas é a categoria dele.
- A categoria guarda o que é comum. Os produtos nascem dentro dela já com tudo.
- Vários produtos entram de uma vez, escritos ou colados.
- O preço de todos é escrito uma vez. Só o produto diferente recebe preço próprio.
- Um produto pode não ter um tamanho ou um grupo. Exemplo: Feijoada sem guarnição.
- Uma categoria pode ter mais de um preço comum. Exemplo: pizzas tradicionais e especiais.
- Mudar a categoria muda todos os produtos, menos o que foi ajustado neles.

O que separa as três:

- **20A, lista (recomendada):** preço de todos em cima, produtos embaixo. O preço próprio fica em amarelo. Aceita "Parmegiana de carne 26 32 38" no campo.
- **20B, quadros:** os produtos ficam juntos no quadro do preço deles.
- **20C, escrever:** um produto por linha, como no cardápio, com prévia antes de criar.

## O que foi recusado

| Rodada | O que era | Motivo |
| --- | --- | --- |
| Antes da 1 | Pedido em etapas, em blocos e em grade | Etapa demais. Perde de vista as informações seguintes |
| 8 | Cadastro que já vinha cheio, com prévia do pedido | Confuso. Não mostrava onde nasce a categoria e o tamanho |
| 9 | Categorias que só andam juntas | Não resolve um item puxar a próxima categoria |
| 10 a 15 | Passos até chegar na 16A | A 16A junta o que ficou de bom |
| 17 | Um produto por vez, e vários com o mesmo preço | A planilha (17B) foi escolhida e virou a 18B |
| 19 | Produto que se liga à categoria | "Não é isso": continua indo de produto em produto |

Regras gerais de tela que saíram dessas rodadas:

- Mostre a tela do zero, com poucos e com muitos dados.
- Não escreva texto que explica o óbvio. Quem usa é profissional.
- Não coloque prévia do Novo pedido no cadastro.
- Escolha sempre o jeito mais simples para quem opera.

## O que a pesquisa mostrou

Quatro frentes, em 26/12/2026. Parte veio de trechos de busca, então confira a página antes de citar.

- No Brasil, a maioria liga o complemento produto por produto: [Goomer](https://ajuda.goomer.com.br/cardapio-digital/painel/cardapio/opcionais/como-associar-opcionais-em-produtos), [Saipos](https://intercom.help/meajuda-saipos/pt-BR/articles/17020505-cadastro-e-edicao-de-opcionais-criados-manualmente).
- A pizza é a exceção: o tamanho fica na categoria e o sabor recebe nome e preço ([Saipos](https://intercom.help/meajuda-saipos/pt-BR/articles/17020511-cadastro-de-pizzas-no-cardapio), [iFood](https://developer.ifood.com.br/en-US/docs/guides/catalog/v2/)).
- O mais próximo do desenho 20 é o [Aliv Hub](https://alivhub.com.br/tutoriais/cardapio-complementos): herda da categoria e desmarca no produto.
- Fora do Brasil, o Toast tem [herança](https://doc.toasttab.com/doc/platformguide/platformUnderstandingInheritance.html) e [cadastro de vários itens por lista](https://support.toasttab.com/en/article/How-to-Bulk-Add-Items-Modifier-Groups-and-Modifiers).
- Em 19 cardápios públicos, definir na categoria resolve 13. Com exceção por produto, resolve 16. A amostra é pequena e foi escolhida por conveniência.
- Cuidados: valor herdado em cinza e próprio em destaque; vazio, zero e "não tem" são coisas diferentes; poder desfazer; avisar quantos produtos uma mudança atinge.

Cenários para testar qualquer proposta:

1. Refrigerante em lata, um preço só.
2. Bolos em pedaço, médio e grande.
3. Parmegianas, cada uma com o seu preço.
4. Hambúrgueres com preço próprio e os mesmos adicionais.
5. Pizzas tradicionais e especiais, com borda e meio a meio.
6. Açaí com duas tabelas de preço e um tamanho único para criança.
7. Marmitas P, M e Família, com Feijoada sem escolhas.
8. O mesmo produto em duas categorias, com preços diferentes.
9. Bolo redondo e retangular, cada formato com os seus tamanhos.
10. Pizza doce sem Família e sem borda.

## O que já existe no código

- `categoria_grupos`: liga um grupo de opções à categoria inteira. A api já tem a rota. A tela ainda não.
- `item_grupos.incluir`: acrescenta ou tira um grupo só naquele produto. Já é a exceção por produto.
- `resolvedor.ts`: calcula o que vale para cada produto, com herança e exceção.
- `POST /v1/cardapio/trazer`: copia o cardápio entre lojas da mesma conta. É cópia, não ligação.
- Importação de cardápio por foto, PDF, texto ou CSV, em `frontend/src/modules/cardapio/importacao/`.

O que falta, a confirmar no código antes do plano:

- **Preço por produto e tamanho.** Hoje o preço final é a base do item mais o acréscimo da opção. O desenho pede preço próprio em cada tamanho.
- **Mais de um preço comum na mesma categoria.**
- **Lista ligada a várias opções.** `grupos_opcoes.aplica_a_opcao_id` aceita uma opção só. A 16A liga a mesma lista a Redonda e Quadrada.
- **Tirar um tamanho de um produto só.** Hoje a exceção é do grupo inteiro.
- **Desligar um grupo da categoria.** A api responde 422 `remocao_vinculo_nao_suportada`.
- **Criar vários produtos de uma vez**, em uma só gravação.
- **Mover produto de categoria.** Hoje isso apaga as exceções dele.

Depois do cadastro, confira quem lê o cardápio: Novo pedido, salão, relatórios, ficha técnica, atendente e cópia entre lojas.

## O que fazer, em ordem

1. Escolher entre 20A, 20B e 20C.
2. Ajustar a escolhida e juntar com a 16A. Na 20, a subcategoria vale para a categoria inteira. Ligar só à Redonda ainda é feito na 16A.
3. Decidir o mesmo produto em duas categorias. No desenho de hoje, ele é cadastrado duas vezes.
4. Conferir no celular. Nenhuma tela do artefato foi testada em celular.
5. Planejar a migration e mostrar o plano.
6. Implementar banco, api e tela, com testes.
7. Pedir o ok e aplicar a migration na nuvem.
8. Publicar a 7B e o cadastro, com ok.

### Outras pendências do mesmo período

- Dono de duas lojas: cada e-mail deve abrir na sua loja, com acesso às duas. Falta a tela de convite do dono.
- Pessoa que deixa de ser motoboy continua aparecendo em Entregas.
- Motoboy: escala do dia num lugar só para uma ou várias lojas, aviso e confirmação por WhatsApp, cadastro feito pela própria pessoa e lançamento por foto do QR Code. Só o QR Code na comanda está pronto, e falta testar com foto real.
- Repasse do motoboy: mesmo endereço na mesma remessa paga uma vez. Com cerca de uma hora de diferença, o dono decide. Só o dono vê.
- Plataformas de entrega: ver [PLANO-integracao-plataformas.md](PLANO-integracao-plataformas.md).
- Entre lojas do mesmo dono: pedido, venda e valor a pagar nunca se somam. Apagar ou desativar vale só na loja em que foi feito.

## Preparar o outro computador

```bash
git clone https://github.com/Ferreira-Jefferson/whaviso.git
cd whaviso
git switch development
npm install
npm run install:all
```

- Se o projeto já existe lá: `git switch development` e `git pull --ff-only`.
- Os arquivos `backend/.env` e `frontend/.env` não vão no git. Copie do cofre de senhas.
- Os testes usam o Postgres local, com o banco `whaviso_dev`. Prepare com `bash scripts/validate_migrations.sh whaviso_dev`, dentro de `backend/`.
- Não ligue o `zap` com credenciais de produção: ele envia WhatsApp de verdade.
- Dados e combinados da loja piloto não ficam neste repositório. Estão numa [página privada](https://claude.ai/artifact/3iVUSKCpTzA24gSFJnitun), que só abre com a mesma conta do artefato.
