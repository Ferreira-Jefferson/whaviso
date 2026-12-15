# Conferência dos achados da rodada 5 (Patrícia, rodada 6)

Contagem (13 linhas): 10 corrigidos, 0 parciais, 3 continuam (2 do laboratório ou do navegador, 1 só registro).

## Os 2 achados da rodada 5

| id | estado | evidência curta |
| --- | --- | --- |
| patricia-r5-001 Conta fixa sem repetição | corrigido | Novo lançamento tem "Repetir todo mês". Aluguel (05/01/2027), gás (20/12) e luz (10/01) mostram "Repete todo mês" e "Parar de repetir". Parar de repetir tira o selo do aluguel. Ver P3 no índice: a próxima conta só aparece 30 dias antes e a tela não explica. |
| patricia-r5-002 "Mais vendidos" sem salão | corrigido | Dashboard: Cappuccino 6 un. (4 de pedidos + 2 da comanda), Brownie 4, Fatia 3. Só pedidos entregues entram. Faturamento R$ 583,00 = 543,00 + 40,00 do salão. |

## Os P3 do índice da rodada 5

| item | estado | evidência curta |
| --- | --- | --- |
| "Entrada invalida: id" sem acento | corrigido | GET /v1/pedidos/abc: `Entrada inválida: id`. |
| Cargos sem "Confeiteira" | corrigido | Nova pessoa lista Confeiteira, Padeiro, Pizzaiolo e outros. Cadastrei Júlia Prado como Confeiteira. |
| Primeiros passos manda para Pessoas | corrigido | "Cadastrar motoboy" leva a /motoboys. O texto diz "Na tela Motoboys, toque em Novo motoboy". |
| "Desativar" motoboy sem confirmação | corrigido | Diálogo "Desativar Rafael Dias?" com "Voltar" e "Desativar". |
| "Primeiro pedido" conta pedido do simulador | continua (só registro) | Com pedidos do simulador a faixa mostra 4 de 5. No uso real isso é certo. |
| Despacho: bairro sem zona sem aviso | corrigido | Pedido do Itaim mostra "Fora da área de entrega" nos cartões e, ao sair, o diálogo "Entrega fora da área e sem taxa" com "Sair mesmo assim". |
| Celular não entra | corrigido | Com o perfil já logado, o celular abre Pedidos com faixa compacta ("4 de 5 passos") e o menu "Mais" não abre sozinho. Entrar por um segundo perfil continua sem resposta no laboratório (botão do Google). |
| Salão e Estoque: baixa certa | corrigido | Igual à rodada 5: farinha 19,2 kg, açúcar 14,4 kg, ovos 48, chocolate 4,4 kg. |
| Novo grupo: itens desmarcados | corrigido | "Obrigatória" mostra "Escolha 1 · obrigatório" na lista. Sem item marcado aparece o aviso com "Salvar mesmo assim". "Escolha obrigatória" sugere máximo 1. |

## Pendências da rodada 4 que ainda estavam abertas

| item | estado | evidência curta |
| --- | --- | --- |
| ERR_ABORTED em GETs ao trocar de página | continua | Aparece em quase toda troca de página (pedidos, despacho, contas-pagar). Ruído do navegador, sem efeito visível. |
| Combo: lista não aceita `selecionar` | continua (laboratório) | O comando falha no campo "Adicionar item ao combo". Pelo teclado (clicar, ArrowDown, Enter, "Adicionar") o combo "Terça doce" (Fatia + Cappuccino, R$ 26,00, só terça) foi criado. |

## Também conferido da lista desta rodada

- Entregas: concluir a corrida (Rafael, pedidos 001 e 003) marca os dois como entregues e o motoboy volta a "Livre". "Na rua" mostra "Fiado (paga depois): não cobrar na porta" e "Fora da área".
- Pedido à mão em Campo Belo: taxa R$ 10,00 casada pelo bairro; a tela Entregas mostra "Motoboy recebe: R$ 6,00". "Adicionar item" sem escolher item não cria linha vazia.
- "Mover": pedido pronto de entrega mostra "Ir para Entregas"; pedido com problema oferece "Em preparo Retomar", "Pronto Retomar", "Entregue Retomar".
- Cardápio: grupo com mínimo 1 aparece como obrigatório; o diálogo avisa quando nenhum item está marcado.
- Salão: "Nova mesa" cria 4 mesas de uma vez; Salão e Caixa mostram o nome da loja no título.
- Canais: o diálogo do iFood diz "Este canal vai ficar na loja Fornada Doceria & Café". Números e o diálogo do WhatsApp batem ("Não precisa de QR code", janela da Meta).
- Financeiro: "Mais vendidos" ok; esperado do caixa atualiza com pedido (R$ 208,00 para R$ 222,00), não com comanda (achado r6-001). A baixa do fiado diz "Escolha a forma de pagamento."
- Equipe: cancelar convite e convidar o mesmo e-mail de novo funciona. O "Não pode" cita "chaves da IA, do WhatsApp e do Pix". A gerente sem formulário da chave da IA: não testado (segundo perfil não entra no laboratório).
- Motoboys: aviso de nome repetido com "É outra pessoa: cadastrar mesmo assim", confirmação de Desativar e aviso de falta de telefone. "Unir" não testado (só um motoboy cadastrado).
