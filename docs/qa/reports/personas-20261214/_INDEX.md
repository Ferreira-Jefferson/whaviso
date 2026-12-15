# Personas de restaurante, 14/12/2026: o que melhorar no whaviso

Três donos de restaurante usaram o whaviso pela tela, do cadastro ao fechamento do dia, no
laboratório local (`backend/scripts/personas/`). Eles acharam 41 problemas: 17 P1, 24 P2 e nenhum P0.

- **Isolamento entre restaurantes: sem vazamento.** As 3 personas tentaram ler dados das outras
  (troca de `x-loja-id` e ids alheios). Todas as leituras voltaram 404.
- **Os maiores bloqueios estão na configuração da loja.** Os três donos travaram nos mesmos 2 pontos:
  horário de atendimento e grupo de opções.
- **Duas lojas funcionam isoladas, mas não juntas.** O Kenji não tem visão das duas lojas, nem motoboy
  compartilhado, nem gerente por loja.

| Persona | Perfil | Achados | Relatórios |
| --- | --- | --- | --- |
| Cida | marmitaria, 1 loja, só WhatsApp, no celular | 12 | [cida/](cida/_INDEX.md) |
| Kenji | 2 lojas (japonesa e brasileira), salão, iFood, 3 motoboys | 16 | [kenji/](kenji/_INDEX.md) |
| Patrícia | doceria com encomenda, estoque, marketing e fiscal | 13 | [patricia/](patricia/_INDEX.md) |

## Prioridade 1: corrigir primeiro

### 1. Loja nova não consegue cadastrar o horário de atendimento (3 de 3 personas)

- No dia sem horário, a tela mostra só "Sem horário cadastrado.". O botão "Abrir neste dia" não aparece.
- Causa confirmada: o botão fica dentro do ramo `else`, que só roda quando o dia já tem faixa
  (`frontend/src/modules/lojas/disponibilidade/EditorHorarioAtendimento.tsx:107` e `:172`).
- Efeito: toda loja nova fica fechada todos os dias, e o atendente fica em silêncio.
- Relatórios: cida-001, kenji-001, patricia-004.

### 2. O grupo de opções não se liga ao item do cardápio (3 de 3 personas)

- O dono cria "Mistura do dia", "Tamanho" ou "Recheio", mas não acha onde ligar o grupo ao item.
- Efeito: a escolha obrigatória não chega ao pedido nem à cozinha. A marmita sai sem a mistura,
  e o bolo sai sem tamanho e sem recheio.
- Relatórios: cida-003, kenji-004, patricia-003.

### 3. O pedido não mostra o que a cozinha e o motoboy precisam (2 personas)

- Nenhuma tela mostra o troco, a forma de pagamento, a observação nem as opções escolhidas.
- A encomenda não tem data de entrega, antecedência mínima nem sinal. Não há visão das encomendas da semana.
- Relatórios: cida-008, patricia-005, patricia-006.

### 4. A cozinha pula o despacho

- O fluxo não tem o estado "pronto". O "Pronto" da cozinha leva a entrega para "Saiu para entrega"
  sem motoboy, e a retirada direto para "Entregue".
- O despacho chama de "Prontos para sair" os pedidos que só entraram em preparo.
- Efeito: o motoboy nunca é atribuído pela tela de despacho.
- Relatórios: kenji-011 (mais P3 da Cida).

### 5. Fechar o dia não mostra o dinheiro do delivery (2 personas)

- O caixa registra só a venda de balcão. Os pedidos de entrega pagos em Pix ou dinheiro ficam fora.
  O caixa e Relatórios > Pagamentos mostram R$ 0,00 com pedidos entregues.
- Não existe fiado. Fechar o caixa não mostra a diferença contada.
- O faturamento não inclui o salão. Dashboard e Relatórios mostram totais diferentes (taxa de entrega).
- Relatórios: cida-012, kenji-016.

### 6. Não existe tela para lançar pedido à mão

- O cliente que liga ou chega ao balcão não tem como virar pedido. A api já tem `POST /v1/pedidos`
  (origem `manual`). Falta a tela.
- Relatório: cida-011.

### 7. Conectar o WhatsApp exige saber a Meta por dentro (3 de 3 personas)

- O formulário pede "Código da Meta", phone number ID e WABA ID, sem fluxo guiado.
- No laboratório, conectar o número e o iFood deu "Erro interno" (500). Parte disso vem do laboratório:
  falta a credencial `CANAIS_MASTER_KEY`. A tela de erro cru, sem orientação, é do app.
- Relatórios: cida-004, cida-005, kenji-007, kenji-008.

## Prioridade 2: dono de mais de uma loja

### 8. O motoboy compartilhado vira duas pessoas

- O Bruno precisa de 2 cadastros, um por loja. Ele aparece "Livre" numa loja enquanto entrega pela outra.
- Ninguém soma o que pagar a ele nas duas lojas.
- Relatórios: kenji-006, kenji-010.

### 9. Não há visão das duas lojas juntas

- Dashboard e Relatórios mostram só a loja ativa e ficam fora do menu principal.
- O código do pedido se repete nas duas lojas (ex.: 261214-001). O nome da loja aparece só num chip.
- Relatórios: kenji-013, kenji-014, kenji-015.

### 10. Não há equipe por loja

- O dono não tem tela de convite nem cargo de gerente. O convite existe só na api (`/v1/convites`).
- Efeito: a gerente do sushi não tem como entrar só no sushi.
- Relatório: kenji-009.

### 11. Trabalhar com duas abas confunde a loja ativa

- Recarregar (F5) uma aba troca a loja dessa aba para a última escolhida na outra.
- Criar uma loja troca a loja ativa sem aviso.
- Relatório: kenji-002.

### 12. O cardápio não se reaproveita entre lojas

- Não dá para copiar item nem bebida igual de uma loja para a outra.
- Não há item por dia da semana (feijoada só no sábado).
- Relatório: kenji-005.

## Prioridade 2: outros pontos de uso

| Tema | O que acontece | Relatórios |
| --- | --- | --- |
| Pedido fora da área | No WhatsApp real, o atendente recusa (`apps/atendente/.../nodes/endereco.ts:35`). Pedido sem zona, vindo de outro canal, não ganha aviso no despacho. | cida-009, kenji-012 (rebaixados: a taxa zero veio do simulador) |
| Primeiros passos | Loja nova não tem guia. O motoboy fica escondido em Pessoas. | cida-002, cida-006 |
| Criar loja | O endereço aparece "em branco" e o erro diz que falta campo. | patricia-001 |
| Zonas | Criar uma zona fecha a janela da loja. | kenji-003 |
| Problema no pedido | Um pedido entregue não aceita "problema" (marmita errada). | cida-010 |
| Pix | A tela de recebimento fala em "taxa de intermediação" sem explicar. | cida-007 |
| Custo | A ficha técnica não mostra o custo nem a margem do bolo. | patricia-007 |
| Contas a pagar | O vencimento só se escolhe no calendário. | patricia-012 |
| Fiscal | Não há emissão de nota para empresa (CNPJ). | patricia-013 |
| Salão | Fechar a comanda sem caixa aberto não explica o bloqueio. | patricia-011 |
| Importação | Importa só por foto e exige chave de IA, sem caminho para quem não tem. | patricia-002 |
| Conhecimento | O filtro bloqueia texto legítimo do atendente. | patricia-010 |
| Fidelidade e campanha | O caso "10 cafés, 1 grátis" e a campanha para inativos não cabem. | patricia-009 |
| Acentos | Telas sem acento: Estoque, Contas a pagar, Salão, Caixa, Clientes, Relatórios. | patricia-008 |

## P3 que se repetem nas 3 personas

- Toda janela tem o `aria-label` "Sair da conta?" (leitor de tela e testes).
- Toda página chama `GET /v1/plataforma-painel/eu` e recebe 403 para quem não é operador.
- O selo "Offline" e o menu completo aparecem antes de a conta ter loja.
- No caixa, digitar "100" vira R$ 1,00.
- Promoções tem `<button>` dentro de `<button>`.
- O menu "Mais" tem 25 itens. Termos como "Despacho", "Fiscal" e "Atendente em silêncio" assustam a Cida.

## O que ficou sem testar

- WhatsApp real, iFood homologado e atendente com IA: o laboratório não tem Meta, iFood nem LLM.
  Os pedidos desses canais vieram do simulador (`clientes_simulados.mjs`), que pula o atendente.
- Isolamento só por leitura. Nenhuma persona tentou alterar dado alheio.
- Login da gerente: não existe tela de convite.
- Emissão de nota fiscal e envio de campanha.
