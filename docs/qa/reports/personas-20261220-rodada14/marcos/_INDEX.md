# Índice, marcos, rodada 14

Sem achado P0, P1 ou P2.

Itens reverificados: marcos-r12-009 verificado, marcos-r12-004 verificado, salão (fechar comanda com caixa aberto) verificado.

## P3

- Atendente > Fluxo, Mapa: o desenho do fluxo abre minúsculo (texto quase ilegível) dentro do quadro grande; o gerente precisa usar o zoom. O console traz aviso do React Flow ("parent container needs a width and a height") ao alternar Lista e Mapa.
- Pedido: "Marcado por Marcos" usa o nome tirado do e-mail, não o nome do cadastro (Marcos Lima). Combinado, só registro.
- Mapa do fluxo: o rótulo de leitor de tela das setas diz "Edge from saudacao to pedir_categoria" (inglês e id técnico). Só aparece na árvore de acessibilidade.
- Conta marcos@fornadadoceria.lab não tinha loja no banco desta rodada; foi preciso criar a Fornada por semente com outra dona.

## Complemento (encomenda, estoque, clientes_fiado)

Sem achado P0, P1 ou P2. Itens reverificados: marcos-r12-001 (encomenda retirada com confirmação do saldo), marcos-r12-005 (aba Itens e controle por item), marcos-r12-003 (limite de revelações com tempo), todos verificados na rodada 14.

## Fase 3

| id | sev | fase | rota | título |
| --- | --- | --- | --- | --- |
| marcos-r14-001 | P2 | fim | /pedidos | Menu e aviso de acesso só mudam depois de recarregar a página |
| marcos-r14-002 | P2 | fim | /acessos | Não existe como rebaixar um cargo pela tela, só "Tirar acesso" |

Itens reverificados: marcos-r8v-16, marcos-r8v-18 (após F5) e marcos-r8v-19 verificados. Isolamento sem vazamento.

P3:
- Fechamento do caixa diz "2 pedidos com problema (R$ 24,00)", o quadro de Pedidos mostra 1 problema.
- Gerente não vê "Gerar novo link" nos convites pendentes, a dona vê.
- Na tela de caixa, após "Incluir no caixa", aparece falha de rede ERR_ABORTED no console (consulta cancelada ao recarregar, sem efeito na tela).
- Conta apoio-r14@ (atendente) vê "Caixa" e "Dashboard" no menu. Conferir com a ficha da Joana.
