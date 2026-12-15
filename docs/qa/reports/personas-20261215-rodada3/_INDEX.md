# Personas de restaurante, rodada 3 (15/12/2026): 18 achados novos, nenhum P0

A rodada 3 repetiu o uso real das 3 personas pela tela, do cadastro ao fechamento do dia, depois
das correções da rodada 2 ([personas-20261214-rodada2](../personas-20261214-rodada2/_INDEX.md)). O
laboratório começou com o banco recriado e as migrations até a `0116`.

- **Rodadas anteriores: 26 de 34 itens conferidos estão corrigidos.** 7 ficaram parciais e 1 continua
  (Pessoas aceita motoboy duplicado sem aviso). Detalhe em cada `_conferencia-rodada2.md`.
- **Achados novos: 7 P1 e 11 P2.** Os 2 P1 do motoboy (Cida e Patrícia) têm a mesma causa.
- **Isolamento entre restaurantes: sem vazamento.** Patrícia e Kenji usaram lojas, pedidos e clientes
  alheios. Todas as leituras deram 404. A gerente do Kenji também não viu a outra loja.

| Persona | Achados novos | Conferência | Relatórios |
| --- | --- | --- | --- |
| Cida | 1 P1 e 4 P2 | 4 corrigidos, 2 parciais | [cida/](cida/_INDEX.md) |
| Kenji | 5 P1 e 4 P2 | 11 corrigidos, 4 parciais, 1 continua | [kenji/](kenji/_INDEX.md) |
| Patrícia | 1 P1 e 3 P2 | 11 corrigidos, 1 parcial | [patricia/](patricia/_INDEX.md) |

## P1: o que trava o dono

- **Cadastrar motoboy pela tela Motoboys falha.** Aberta pelo endereço ou com F5, a tela fica sem
  loja ativa. O `GET /v1/motoboys-conta` dá 403, a lista de lojas fica vazia e o formulário pede
  "Escolha a loja" sem campo ([cida-r3-001](cida/001-novo-motoboy-pede-loja-sem-campo.md),
  [patricia-r3-001](patricia/001-motoboy-recarregar-pagina-sem-loja.md)).
- **O convite da gerente trava em "Entrando na equipe...".** Ao recarregar, vem 409
  `convite_ja_aceito` ([kenji-r3-006](kenji/006-convite-fica-em-entrando-na-equipe.md)).
- **A gerente abre e envia "Conectar número".** A api recusa só porque falta configuração (503), não
  por permissão ([kenji-r3-007](kenji/007-gerente-ve-conectar-numero-whatsapp.md)).
- **"Mais um período" no horário falha calado** com 422 `horario_sobreposto`
  ([kenji-r3-001](kenji/001-mais-um-periodo-falha-calada.md)).
- **A zona de raio esconde o aviso de fora da área** ([kenji-r3-003](kenji/003-raio-esconde-fora-da-area.md)).
- **A tabela "Por loja" do Dashboard não soma o total** ([kenji-r3-005](kenji/005-dashboard-por-loja-nao-soma-o-total.md)).

## P2: o que mais pesa no dia a dia

### Entregas e motoboys

- Entregas esconde os pedidos que já saíram ([cida-r3-002](cida/002-entregas-nao-mostra-pedido-em-rota.md)).
- Entrega por aplicativo exige um motoboy cadastrado ([patricia-r3-003](patricia/003-entrega-por-aplicativo-exige-motoboy.md)).
- O seletor de loja do motoboy parece escolhido, mas não está ([kenji-r3-002](kenji/002-motoboy-loja-parece-escolhida-mas-nao-esta.md)).
- Pessoas aceita motoboy duplicado sem aviso ([kenji-r3-004](kenji/004-pessoas-aceita-bruno-duplicado-sem-aviso.md)).

### Números do fim do dia

- O pedido com problema some do caixa e do acerto. A entrega fora da área paga R$ 0,00 ao motoboy, e
  a tela não explica ([cida-r3-005](cida/005-numeros-sem-explicacao-problema-e-motoboy-zero.md)).

### Pedidos e cardápio

- O aviso de pedido novo não apareceu, e a aba fica em "Entregue" ([cida-r3-004](cida/004-aviso-de-pedido-novo-nao-apareceu-e-aba-fica-em-entregue.md)).
- O grupo de opções novo salva sem nenhum item marcado ([cida-r3-003](cida/003-grupo-de-opcoes-novo-nao-vale-para-nenhum-item.md)).

### Canais, marketing e textos

- O iFood diz "você já pode guardar a credencial" e recusa com 503 ([kenji-r3-008](kenji/008-ifood-diz-pode-guardar-credencial-mas-recusa.md)).
- A campanha não tem mensagem nem caminho para conseguir uma ([patricia-r3-002](patricia/002-campanha-sem-mensagem-sem-caminho.md)).
- Os primeiros passos dizem "4 de 5" com 6 etapas na lista ([kenji-r3-009](kenji/009-primeiros-passos-conta-5-etapas-mas-lista-6.md)).
- Textos sem acento continuam: "Enderecos", "Mes" e "nao" nas mensagens da api ([patricia-r3-004](patricia/004-textos-sem-acento-persistem.md)).

## P3 que as 3 personas viram

- `GET /v1/acessos/minhas` dá 403 no console no primeiro acesso.
- A tela Motoboys vazia ainda fala em "Despacho".
- O código do pedido se repete entre lojas.
- "Mover" diz "Dá para voltar uma etapa", mas só mostra "Avançar".
