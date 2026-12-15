# Achados da persona Patrícia (Fornada Doceria & Café)

| id | sev | fase | título |
| --- | --- | --- | --- |
| 001 | P2 | 1 | Endereço "em branco" contradiz o erro de campos obrigatórios |
| 002 | P2 | 2 | Importação só por foto e exige chave de IA, sem caminho |
| 003 | P1 | 2 | Grupos de opções não ligam ao item |
| 004 | P1 | 1 | Horário de atendimento impossível de cadastrar |
| 005 | P1 | 4 | Cards de pedido sem detalhe e sem visão de encomendas |
| 006 | P2 | 4 | Sem antecedência mínima nem sinal |
| 007 | P2 | 3 | Custo e margem do bolo não aparecem |
| 008 | P2 | 3, 7, 8 | Textos sem acento |
| 009 | P2 | 6 | Fidelidade, promoção e campanha não cobrem o caso |
| 010 | P2 | 5 | Filtro do Conhecimento bloqueia texto legítimo |
| 011 | P2 | 8 | Fechar comanda sem caixa aberto não explica |
| 012 | P2 | 7 | Vencimento só por calendário |
| 013 | P2 | 7 | Fiscal: sem emissão para empresa |

## P3 (sem arquivo próprio)
- 403 em `GET /v1/plataforma-painel/eu` em toda página, para quem não é operador.
- Todo modal tem aria-label "Sair da conta?".
- Criar zona de entrega fecha o modal inteiro da loja.
- "Mínimo" e "Escolha obrigatória" são redundantes no grupo de opções.
- Preço da opção não diz que soma ao preço do item.
- Aviso de console em Promoções: `<button>` dentro de `<button>`.
- Estoque: "Mínimo: 2 kgCusto: R$..." sem separador.
- Banner "Offline" some quando o realtime conecta; `ERR_ABORTED` em `/realtime/stream`.
- Criar mesa pede "Lugares" sem valor padrão.

## Isolamento (fase 9)
GET com meu token e minha loja nos ids da Cida e do Kenji deu 404. Troca de `x-loja-id` para as lojas deles deu 404. Nenhum vazamento.
