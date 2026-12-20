# Diário, marcos, rodada 14, fase 2

- O navegador marcos abriu com sessão antiga (marcos-t12). Saí pelo "Sair" e entrei com marcos@fornadadoceria.lab: "Nenhuma loja definida". A conta não tinha loja no banco desta rodada.
- Para ter um e-mail só de letras, rodei a semente da Patrícia com dona `patriciaquatorze@fornadadoceria.lab` (sem trecho). Ela criou uma Fornada nova e convidou marcos@, que aceitou. Entrei de novo e abri a Fornada certa.
- Atendente > Fluxo: criei "Fluxo de domingo". Lista de etapas, mapa e cabeçalho da etapa selecionada só com o nome. Item 009 passou.
- Pedidos: 3 pedidos do simulador. Marquei o 001 como problema: "Marcado por Marcos em 20/12/2026 às 17:16". Cancelei o 002: "Cancelado por Marcos em 20/12/2026 às 17:17". Item 004 passou. O nome sai do e-mail ("Marcos"), não "Marcos Lima".
- Caixa: gerente abre caixa (saldo R$ 100,00). Salão: comanda na Mesa 1, 2 Cappuccino (R$ 28,00), fechei com Pix. Mesa ficou Livre, Caixa mostra Salão R$ 28,00 e Pix R$ 28,00. Fechei o caixa com R$ 100,00 contados, diferença zero.
- Regressão rápida: Mover para Em preparo, Cozinha (Iniciar preparo e Pronto), Entregas, Estoque, Clientes e Novo pedido abrem normais.
- Fase 2: concluída. Sem achado P0 a P2.

## Complemento (encomenda, estoque, clientes_fiado)

- Conferi a conta: marcos@fornadadoceria.lab, uma só loja (Fornada, papel gerente, id f9cf8ff9). Não toquei na loja da Patrícia.
- Encomenda: o simulador não pede encomenda, então fiz como no balcão. Novo pedido, cliente novo (Dona Lúcia), Retirada, Bolo de aniversário 1 kg com Brigadeiro (R$ 120,00), "É uma encomenda" para 23/12 às 10:00, sinal R$ 60,00 em Pix. Card: "Sinal R$ 60,00 · Falta receber R$ 60,00". Em Mover, "Cliente retirou" pede confirmação ("Você recebeu os R$ 60,00 que faltam? ... deixe o pedido onde está"). Voltar não concluiu. Concluir: "Pago por inteiro". Passou.
- Obs.: "Encomendas da semana" mostra 14/12 a 20/12 e "Nenhuma encomenda nesta semana"; a minha é de 23/12 (semana seguinte), então não apareceu ali, certo.
- Estoque: insumo Farinha de trigo, saldo 10, saída de 3 ficou 7 un. Aba Itens: texto sem "api". Liguei o controle do Brownie com 1 unidade e o pedido de 2 deu "Sem estoque suficiente para: Brownie". Desliguei o controle depois. Passou.
- Clientes e fiado: pedido fiado de R$ 14,00 para a Dona Lúcia. O detalhe mostra "Fiado em aberto R$ 14,00", "Gasto R$ 134,00" e "Este acesso fica registrado". Pela rota, 10 revelações passam e a 11ª dá 429; na tela o aviso diz "Tente de novo em cerca de 1 minuto". Passou.
- Foi preciso o caixa? Não. O pedido de encomenda não exigiu caixa aberto. Nenhum passo da fase 3.
- Dica de uso: no Novo pedido, o radio "Retirada" também existe no filtro do quadro atrás; clicar pelo nome pega o filtro (isso é do navegador de teste, não do app).
- Complemento: concluído, sem achado P0 a P2. Navegador fechado.
