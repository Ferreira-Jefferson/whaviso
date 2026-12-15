# Diário do Kenji, rodada 2 (14/12/2026)

- Fase 1 Primeiro acesso: concluída. Antes de ter loja o menu vem enxuto (melhor que na rodada 1). Criei o sushi e apareceu o aviso "Falta pouco... 0 de 6 passos". Gostei.
- Fase 2 Segunda loja e abas: concluída. A janela "Nova loja" avisa que esta aba passa a mostrar a nova loja. Duas abas, F5 em cada: cada uma ficou na sua loja.
- Fase 3 Configurar: parcial. Horário: "Abrir neste dia" resolve, mas não sei se salvou (sem botão nem "Salvo"). Zonas por bairro e raio com mapa. Importei o cardápio colando lista e copiei as Bebidas para a outra loja. Grupo Arroz ligado ao Temaki. Motoboy: "Atende também em" falhou; "Unir" funcionou. Pix e acerto do motoboy não testei.
- Fase 4 Canais: parcial. WhatsApp pede código e ids com passo a passo; iFood devolve mensagem clara de recurso não ativado.
- Fase 5 Acesso da Larissa: travada. Tela Acessos boa, mas "Criar convite" falha. Caixa-postal vazia.
- Fase 6 Sexta à noite: concluída. 5 pedidos por loja pelo simulador (taxas e totais conferem). Cozinha só com pedidos da loja da aba. Despacho com Bruno nas duas lojas, avisando "Ocupado em outra loja". Mesas e comandas nas duas lojas; Temaki e Feijoada entraram sem opção e sem aviso do dia.
- Fase 7 Fora da área: concluída. Aparece o aviso "Fora da área", mas a taxa é R$ 0,00 e deixa despachar.
- Fase 8 Fechamento: parcial. Caixa fechado na Vó Lurdes (resumo com Salão e Delivery). Dashboard e Relatórios "Todas as lojas" somam certo. Não achei o acerto somado do Bruno nem o relatório separado para o sócio.
- Fase 9 Isolamento: concluída. Sem vazamento (ver abaixo).

## Isolamento
- Aba do sushi pedindo pedido e zona da Vó Lurdes pelo id: 404.
- Minha sessão com ids de pedido, cliente e zona da Cida e da Patrícia: 404.
- Minha sessão com a loja da Cida e da Patrícia no cabeçalho: 404 em todas as rotas.
- /v1/motoboys-conta e /v1/lojas só listam as minhas duas lojas.
- Pela tela, /pedidos/<id da Cida>: página 404.

## Notas do laboratório
- A sonda-api corta a resposta em 3000 caracteres.
- Um POST de sonda para a api foi bloqueado pelo auto mode; não insisti.
- Rotas diretas /entregas, /acessos e /contas-pagar dão 404; as rotas reais são /despacho, /equipe e o menu Financeiro.
