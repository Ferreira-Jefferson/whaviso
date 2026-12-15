# Achados da persona cida, rodada 5 (15/12/2026)

| id | sev | fase | rota | título |
| --- | --- | --- | --- | --- |
| cida-r5-002 | P1 | Um cliente liga | /despacho | Pedido lançado à mão fica "sem zona" e o Diego ganha R$ 0,00 |
| cida-r5-003 | P1 | Equipe | /equipe | "Gerar novo link" apaga o convite e o e-mail fica "revogado pela Whaviso" |
| cida-r5-001 | P2 | Almoço de terça | /despacho | Fiado em "Na rua" diz "Pagamento não informado" |
| cida-r5-004 | P2 | Deixar a loja pronta | /lojas | Aviso "0 de 5 passos" não atualiza até recarregar |

Conferência da rodada 4: [_conferencia-rodada4.md](_conferencia-rodada4.md). Diário: [diario.md](diario.md).

## P3 (sem arquivo)

- Entregas no celular: o rótulo "MOTOBOYS" do quadro de números fica cortado ("MOTOB") na borda direita.
- Novo pedido à mão: ao tocar em "Adicionar item" nasce uma segunda linha de item vazia.
- Menu Mais: o grupo (Operação, Configuração) abre sozinho conforme a tela e o toque seguinte fecha; deu para errar o clique.
- A faixa "Falta pouco para abrir a sua loja" ocupa um quarto da tela do celular em todas as telas.
- Motoboy novo é criado sem telefone, e o Diego só recebe aviso com telefone (não avisa).
- Lançar pedido à mão com a aba Concluído aberta não leva a tela para Novo.
- Cardápio: criar grupo exige item antes, e item pede grupo antes; só funciona criando item primeiro (a tela diz "Crie na aba Grupos de opções").
- Grupo "Mistura do dia" novo vem "Escolha livre": para ser obrigatória tem de marcar o quadrado, e o máximo 1 é manual.

## Isolamento

Concluído com a patricia, parcial sem o kenji (ele não gravou ids em 5 min de espera). Gravei os meus ids em `.claude/personas-qa/estado/personas-rodada5/_compartilhado/cida.json`. Com a loja da patricia ativa: lista de pedidos, clientes e outras rotas dão 404 "Recurso não encontrado". Pedido, cliente, pessoa e zona da patricia pelo id, com a minha loja: 404 "não encontrado". Pela tela, `/pedidos/<id>` da patricia mostra "Não encontramos esta página". Nenhum dado alheio apareceu.
