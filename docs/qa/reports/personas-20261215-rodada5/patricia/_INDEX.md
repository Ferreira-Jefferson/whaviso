# Índice, Patrícia, rodada 5 (20261215)

| id | severidade | fase | rota | título |
| --- | --- | --- | --- | --- |
| patricia-r5-001 | P2 | Financeiro e fiscal | /contas-a-pagar | Conta fixa (aluguel, gás, boleto) não tem repetição: tenho que lançar todo mês |
| patricia-r5-002 | P2 | Relatórios, equipe e isolamento | /dashboard | "Mais vendidos" não conta o salão e conta pedido não entregue; o faturamento da mesma tela conta |

Conferência dos achados da rodada 4: ver `_conferencia-rodada4.md` (18 corrigidos, 1 parcial, 2 continuam, 1 deles do laboratório).
Isolamento: sem P0. Todas as leituras com o id das lojas de Cida e Kenji voltam 404 ("Recurso não encontrado", "Pedido não encontrado", "Cliente não encontrado"). A tela abre "Não encontramos esta página" para as URLs com ids alheios.

## P3 (só aqui)

- Mensagem da api "Entrada invalida: id" (HTTP 400) ainda sem acento.
- Cargos de Pessoas não têm "Confeiteira" (só Cozinheira, Ajudante de cozinha etc.). Dá para criar na aba "Cargos", mas eu só descobri lendo a aba.
- Primeiros passos manda "em Pessoas, crie uma pessoa com o cargo Motoboy", mas o caminho certo é a tela Motoboys (o cadastro por Pessoas cria o motoboy sem passar pelo formulário que mostra a loja).
- "Desativar" motoboy não pede confirmação (reversível por "Reativar").
- "Primeiro pedido" em Primeiros passos conta o pedido do simulador ("receba o primeiro pedido real"). No uso real isso é certo, só registro.
- Despacho: pedido de entrega em bairro sem zona (simulador, Itaim) entra com taxa R$ 0,00 e sem aviso no cartão. No formulário "Novo pedido" o aviso "Este bairro está fora da área de entrega." aparece.
- Celular: o navegador em modo celular não chegou a entrar (botão "Continuar com Google" ficou sem resposta no segundo perfil). Pode ser do laboratório; não testei o app no celular.
- Salão e Estoque: baixa certa, igual à rodada 4.
- Novo grupo de opções: os itens vêm todos desmarcados. Salvar assim cria um grupo sem itens (o app avisa "Salvar mesmo assim"). Esperado, mas quem marca "Obrigatória" sem marcar itens não percebe.
