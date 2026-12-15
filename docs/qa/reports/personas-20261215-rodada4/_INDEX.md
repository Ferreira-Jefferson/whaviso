# Rodada 4 das personas (15/12/2026): nenhum P0 nem P1, 5 achados P2

A rodada 4 rodou depois da leva 4 de correções (7 frentes). As 3 personas fizeram tudo pela tela, do cadastro ao fechamento do dia, no laboratório com banco novo.

## Resumo

| Persona | P0 | P1 | P2 | P3 | Conferência da rodada 3 |
| --- | --- | --- | --- | --- | --- |
| Cida | 0 | 0 | 1 | 10 | 13 corrigidos, 3 parciais, 3 continuam, 3 não conferidos |
| Kenji | 0 | 0 | 2 | 5 | 6 corrigidos, 3 parciais, 5 continuam, 4 não testados |
| Patrícia | 0 | 0 | 2 | 12 | 9 corrigidos, 1 parcial, 1 continua |
| **Total** | **0** | **0** | **5** | **27** | **28 corrigidos, 7 parciais, 9 continuam** |

O isolamento entre lojas segue sem vazamento. As sondas de leitura com a loja e os ids de outra conta deram 404 ou 403, e a gerente só vê a loja dela.

## Achados P2

| id | Tela | O que o dono viu |
| --- | --- | --- |
| [cida-r4-001](cida/001-aviso-de-pedido-novo-nao-aparece.md) | /pedidos | O pedido novo chega e nenhum aviso aparece na tela. |
| [kenji-r4-001](kenji/001-relatorio-salao-sem-loja.md) | /relatorios | Em "Todas as lojas", o bloco "Salão (mesas)" repete "Mesa 1" sem dizer de qual loja. |
| [kenji-r4-002](kenji/002-gerente-ve-troca-chave-pix.md) | /pagamentos | A gerente vê o formulário "Trocar a chave" Pix do dono. |
| [patricia-r4-001](patricia/001-na-rua-sem-botao-entregue.md) | /despacho | "Na rua" não tem botão "Entregue"; só dá para fechar o pedido em Pedidos. |
| [patricia-r4-002](patricia/002-grupo-tamanho-aceita-dois-tamanhos.md) | /salao | O grupo do tipo "Tamanho" deixa marcar 1 kg e 2 kg juntos. |

## P3 e pendências que continuam, por área

Os detalhes estão no `_INDEX.md` e no `_conferencia-rodada3.md` de cada persona.

- **Pedidos e entregas:** "Novo pedido" abre em Retirada; Mover só mostra "Avançar"; o aviso de troco menor só aparece ao lançar; o cartão da simulação mostra "Manual" até recarregar; o código do pedido repete entre lojas; `ERR_ABORTED` em `/realtime/stream` a cada troca de página.
- **Cardápio e salão:** Enter não salva a categoria; "Cancelar" do novo grupo não respondeu; a Feijoada ainda aparece lançável fora do dia para o Kenji; o aviso do campo de dinheiro aparece até num aluguel certo de R$ 4.500,00.
- **Caixa, dashboard e relatórios:** o sinal já pago de uma encomenda com problema não aparece à parte; o ticket médio não conta o salão; o bloco do salão não tem custo nem lucro.
- **Equipe, lojas e motoboys:** o convite de atendente com 1 loja vem sem a loja marcada; o link do convite some depois de Concluir; o banner "Falta pouco" aparece para a gerente; não há como desativar um motoboy criado errado; com 1 loja, o cadastro de motoboy não mostra a loja; a zona exige "Valor pago ao motoboy" até para quem só usa aplicativo; as faixas de horário salvam sem aviso; "Custos" no Financeiro confunde com custo fixo; /canais ainda fala em "conta do Facebook".
- **Acentos:** a frente de acentos entrou no `main` depois da rodada (merge `2179379`). O atendente ainda manda cerca de 160 textos sem acento ao cliente final no WhatsApp.
- **Dependem de integração externa:** conectar número (código da Meta e 2 IDs) e o iFood.
