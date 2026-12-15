# Personas de restaurante, rodada 2 (14/12/2026): 16 achados novos, nenhum P0

A rodada 2 repetiu o uso real das 3 personas pela tela, do cadastro ao fechamento do dia, depois
das correções da rodada 1 ([personas-20261214](../personas-20261214/_INDEX.md)). O laboratório
começou com o banco recriado.

- **Rodada 1: 29 de 41 achados corrigidos.** 11 ficaram parciais e 1 continua. Detalhe em cada
  `_conferencia-rodada1.md`.
- **Achados novos: 2 P1 e 14 P2.** O commit `7aeda0a` já corrige os 2 P1.
- **Isolamento entre restaurantes: sem vazamento.** As 3 personas trocaram o `x-loja-id` e usaram ids
  alheios. Todas as leituras deram 404 ou 403.

| Persona | Achados novos | Rodada 1 | Relatórios |
| --- | --- | --- | --- |
| Cida | 4 P2 | 10 corrigidos, 2 parciais | [cida/](cida/_INDEX.md) |
| Patrícia | 7 P2 | 8 corrigidos, 4 parciais, 1 continua | [patricia/](patricia/_INDEX.md) |
| Kenji | 2 P1 e 3 P2 | 11 corrigidos, 5 parciais | [kenji/](kenji/_INDEX.md) |

## P1: convite e "Atende também em" falhavam sem erro HTTP (corrigidos)

- Achados: [kenji-r2-004](kenji/004-convite-gerente-nao-cria.md) e [kenji-r2-002](kenji/002-atende-tambem-nao-salva.md).
- Causa: as 2 rotas pediam `loja_id` no corpo. O `api_client` do front recusa todo corpo com
  `loja_id`, antes de enviar. Por isso, a api nunca recebia a chamada.
- Correção: o campo passou a se chamar `loja_destino_id` (`7aeda0a`). Conferido pela tela: o convite
  mostra o link e o motoboy passa a atender as 2 lojas.
- Guarda: um teste no `shared` recusa `loja_id` em todo contrato de entrada (`6079afd`).

## P2: o que mais pesa no dia a dia

### Fechar o dia: caixa e motoboy (Cida e Kenji)

- O caixa ignora, sem aviso, os pedidos entregues antes da abertura. A Cida perdeu R$ 153,00 no
  fechamento ([cida-r2-004](cida/004-caixa-ignora-pedidos-antes-de-abrir.md)). O Kenji viu o mesmo.
- Nenhuma tela mostra quanto a loja deve a cada motoboy ([cida-r2-003](cida/003-nao-vejo-quanto-devo-ao-diego.md)).
  O Kenji não achou o acerto somado do motoboy compartilhado.

### Despacho e cozinha com pouca informação (3 personas)

- O cartão do despacho não mostra pagamento nem troco ([cida-r2-002](cida/002-despacho-sem-pagamento-e-troco.md)).
- A cozinha não mostra a data da encomenda ([patricia-r2-001](patricia/001-cozinha-sem-data-da-encomenda.md)).
- O número do pedido se repete entre lojas, e o título não diz a loja ([kenji-r2-005](kenji/005-numero-do-pedido-repete-entre-lojas-no-despacho.md)).

### Pedido e salão

- O "Novo pedido" não tem "Fiado" ([cida-r2-001](cida/001-fiado-nao-aparece-no-novo-pedido.md)).
- O salão ignora o grupo obrigatório e o dia da semana do item ([kenji-r2-003](kenji/003-salao-ignora-grupo-obrigatorio-e-dia.md)).

### Configuração da loja

- O horário salva sem aviso. Tab ou Esc perdem a hora ([kenji-r2-001](kenji/001-horario-sem-aviso-de-salvo.md)). A Cida viu o mesmo.
- A antecedência e o sinal ficam escondidos em "Agendamento" ([patricia-r2-007](patricia/007-antecedencia-e-sinal-escondidos-em-agendamento.md)).

### Gestão e marketing (Patrícia)

- A ficha técnica não muda com o tamanho ([patricia-r2-002](patricia/002-ficha-tecnica-nao-muda-com-tamanho.md)).
- A promoção não tem dia da semana, e o carimbo conta compras ([patricia-r2-003](patricia/003-promocao-sem-dia-da-semana-e-carimbo-conta-compra.md)).
- A campanha pede o template aprovado em código e não salva rascunho ([patricia-r2-004](patricia/004-campanha-pede-template-em-codigo.md)).
- O fiscal não emite para empresa. O `PUT /v1/fiscal/config` dá 500 sem a `FISCAL_MASTER_KEY`.
  Deveria dar 503, como os canais ([patricia-r2-005](patricia/005-fiscal-sem-caminho-para-empresa.md)).
- A conta vencida não tem destaque, e a lista sai fora da ordem de vencimento ([patricia-r2-006](patricia/006-conta-vencida-sem-destaque.md)).

## P3 que mais de uma persona viu

- Importar cardápio: o diálogo fica aberto depois de adicionar, sem confirmação (3 personas).
- Retirada: o botão final diz "Entregue", não "Cliente retirou" (Cida e Patrícia).
- Texto sem acento: "Mes" em Relatórios, "Enderecos" e mensagens da api (Cida e Patrícia).
- 403 em `/v1/plataforma-painel/eu` e `/v1/acessos/minhas` no primeiro acesso (Patrícia e Kenji).
- O rótulo do campo de e-mail do convite inclui o texto do botão "Sobre". O leitor de tela lê
  "E-mail da pessoa Sobre: E-mail da pessoa".
