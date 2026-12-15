# Rodada 5 das personas: 0 P0, 3 P1, 6 P2 e 25 P3

As 3 personas (Cida, Kenji e Patrícia) fizeram o ciclo inteiro pela tela, no laboratório local.
O isolamento entre contas e entre lojas da mesma conta está limpo: todo acesso cruzado deu 404.

## P1 (3)

| Id | Achado | Estado |
| --- | --- | --- |
| cida-r5-003 | "Gerar novo link" revoga o acesso do e-mail. O novo convite dá 422 `acesso_revogado`. | Botão corrigido em `fe44cc6`. Falta a api: "Cancelar convite" seguido de convite novo ao mesmo e-mail ainda dá 422. |
| cida-r5-002 | Pedido lançado à mão sai "sem zona". A taxa é cobrada, e o motoboy recebe R$ 0,00. | Aberto |
| kenji-r5-001 | "Concluir corrida" deixa os pedidos em "Saiu para entrega", sem botão "Entregue". O motoboy fica "Ocupado em outra loja". | Aberto |

## P2 (6)

| Id | Achado |
| --- | --- |
| cida-r5-001 | Fiado aparece como "Pagamento não informado" em "Na rua". |
| cida-r5-004 | A faixa "0 de 5 passos" só atualiza ao recarregar a página. |
| kenji-r5-002 | A gerente vê o formulário da chave da IA em Atendente. A api só recusa no envio (403). |
| kenji-r5-003 | Motoboys aceita "Bruno" duplicado na mesma loja, sem aviso. |
| patricia-r5-001 | Conta fixa (aluguel, gás) não tem "repetir todo mês". |
| patricia-r5-002 | Dashboard, "Mais vendidos": não conta o salão e conta pedido não entregue. |

## P3 (25)

Os P3 estão nos índices de cada persona: [cida](cida/_INDEX.md), [kenji](kenji/_INDEX.md) e [patricia](patricia/_INDEX.md).
Os que aparecem em mais de uma persona:

- Primeiros passos manda criar o motoboy em Pessoas. O caminho certo é a tela Motoboys (Kenji e Patrícia).
- Grupo com mínimo 1 é obrigatório na api, mas a tela não marca "(obrigatório)"; o máximo 1 é manual (Cida e Kenji).
- O modal do WhatsApp ainda pede os IDs da Meta (Kenji).
- "Entrada invalida: id" sem acento (Patrícia).

## Conferência da rodada 4

| Persona | Corrigidos | Parciais | Continuam |
| --- | --- | --- | --- |
| Cida | 7 | 4 | 6 |
| Kenji | 19 | 4 | 2 |
| Patrícia | 18 | 1 | 2 |

O detalhe fica no `_conferencia-rodada4.md` de cada persona.

## Limites do laboratório

- O botão "Continuar com Google" não clica no segundo perfil. Por isso, o celular da Patrícia não foi testado.
- O simulador só casa bairro, então a zona por raio não foi provada.
- Sem LLM, WhatsApp real, Pix real nem nota fiscal real.
