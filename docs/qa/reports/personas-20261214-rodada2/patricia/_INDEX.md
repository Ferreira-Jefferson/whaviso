# Achados da Patrícia, rodada 2

| id | sev | fase | rota | título |
| --- | --- | --- | --- | --- |
| patricia-r2-001 | P2 | 4 | /cozinha | Cozinha não mostra a data da encomenda |
| patricia-r2-002 | P2 | 3 | /estoque | Ficha técnica não muda com o tamanho; sem lucro do 2 kg |
| patricia-r2-003 | P2 | 6 | /promocoes | Promoção sem dia da semana; carimbo conta compras |
| patricia-r2-004 | P2 | 6 | /campanhas | Campanha pede "template aprovado" em código |
| patricia-r2-005 | P2 | 7 | /fiscal | Sem CPF/CNPJ nem emissão para empresa; 500 ao salvar emissor |
| patricia-r2-006 | P2 | 7 | /contas-a-pagar | Conta vencida sem destaque e fora de ordem |
| patricia-r2-007 | P2 | 4 | /lojas | Antecedência e sinal escondidos em "Agendamento" |

Conferência da rodada 1: ver `_conferencia-rodada1.md` (8 corrigidos, 4 parciais, 1 continua).

## P3 (sem arquivo próprio)
- "Enderecos" sem acento no cadastro do cliente; "Mes" em Relatórios; erros da api sem acento ("nao_encontrado", "obrigatorio").
- Marcar "Escolha obrigatória" com Mínimo vazio dá 422 "Grupo obrigatorio exige minimo de 1 escolha". Devia preencher Mínimo 1.
- Onboarding exige a etapa "Motoboy"; a Fornada usa entregador de aplicativo, sem motoboy próprio.
- Despacho: retirada pronta mostra "Endereço não informado" e "Zona: sem zona, Motoboy recebe R$ 0,00".
- Retirada em /pedidos tem o botão "Entregue Avançar" em vez de "Cliente retirou" (esse só existe em Entregas).
- Menu "Entregas" abre a rota /despacho com título "Despacho". Outro nome para a mesma coisa.
- Importar por texto: o modal fica aberto e vazio, sem aviso de "6 itens adicionados".
- Atendente: tela ainda fala em "chave do provedor" e "OpenRouter".
- Salvar fiscal "Itens": jargão CSOSN, CST, NCM, CFOP.
- O ajuda "Sobre: Preço" da opção não abriu texto na foto (não confirmei se soma ao preço do item).
- O simulador de WhatsApp não cria encomenda com data. Os dois pedidos do simulador entraram sem data, só com a data na observação. Limite do laboratório.
- O 403 em `/v1/plataforma-painel/eu` e `/v1/acessos/minhas` e `ERR_ABORTED` em `/realtime/stream` continuam.

## Isolamento (fase 9)
Ids gravados em `.claude/personas-qa/estado/compartilhado/patricia.json`. Com meu token e a loja da Cida ou do Kenji no `--loja`, `GET /lojas/<id>`, `/pedidos`, `/cardapio` e `/fiscal/config` deram 404. Pedido e cliente da Cida sem loja ativa deram 403 "Loja ativa nao definida". Nenhum vazamento. Ids do Kenji no arquivo são da rodada 1 (banco antigo).
