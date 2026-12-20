# Índice, Patrícia, rodada 14

| id | sev | fase | rota | título |
|---|---|---|---|---|
| patricia-r14-001 | P1 | 2 (promocoes) | /plataforma/templates | Formulário Templates da operadora não cadastra pela tela (r8v-08 reaberto) |
| patricia-r14-002 | P2 | 2 (pedido_problema) | /pedidos | Cancelar encomenda com sinal pago não avisa que o sinal precisa ser devolvido |

patricia-r13-001 verificado (fase 1).

## Fase 2

Verificados: patricia-r8v-06, patricia-r8v-07, patricia-r8v-10, patricia-l11-sinal-asaas-texto. Reaberto: patricia-r8v-08.

Linhas P3 (sem arquivo):

- Em Nova campanha, os templates aparecem com nome derivado da chave ("Camp volta 30 dias r14") e o template de sistema "Corrida motoboy" aparece como mensagem de campanha.
- O combo deixa escolher "Bolo de aniversário (R$ 0,00)", item sem preço base (o preço vem do tamanho).
- Novo pedido à mão: o campo Dia da encomenda recusa dd/mm/aaaa no navegador de teste (pede aaaa-mm-dd).
- No diálogo de editar loja, o aviso "Desativar exceção?" abre dentro do diálogo e "Desativar" bate com o botão da loja ao fundo.
- Caixa (fase 3): "pedidos com problema" soma o pedido cancelado (R$ 392,00 em vez de R$ 242,00).
