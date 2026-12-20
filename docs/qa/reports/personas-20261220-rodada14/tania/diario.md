# Diário da Tânia, rodada 14, fase 1

- Reabri tania-t12 (o navegador estava fechado). A conta logada era a certa: Caixa da Vó Lurdes, menu enxuto.
- loja2: 42 trocas válidas (7 telas x 6), aviso em 42. Entendi fecha o aviso. Sem clique, o aviso estava na tela aos 22 s e saiu antes de 35 s.
- Primeira tentativa do meu script contou 0 de 42 porque a troca não acontecia (erro do seletor do meu script, não do app). Refeita com o item do menu certo.
- equipe: /equipe e /pedidos dão "Sem permissão" com "Ir para Caixa"; api /pedidos dá 403.
- Fase 1: conta, loja2 e equipe concluídas.

# Fase 2

- Perfil tania-t12 (e-mail tania@grupokenji.lab) abriu direto em /caixa, menu enxuto: conta certa.
- Pedidos: /pedidos dá "Sem permissão" com "Ir para Caixa". Ela confere pedido por Relatórios (Vendas, Pagamentos, Problemas, Retenção, Esta loja ou Todas as lojas), sem telefone de cliente. Nas duas lojas o laboratório não tem pedido entregue, então todos os relatórios vieram vazios (R$ 0,00). Não consegui conferir um pedido real nem a coluna de dados pessoais. Parcial.
- Fiado: o bloco "Fiado: quem deve" está no Caixa de cada loja, com total em aberto (R$ 0,00 nas duas). /clientes é "Sem permissão". Ela não precisa de telefone de cliente.
- tania-r8v-30: Contas a pagar > Fornecedores está vazio nas duas lojas (Ativos e Todos). Sem fornecedor, não há botão Revelar para ver. Só o formulário "Novo fornecedor" abre (campo Telefone normal, sem Revelar). Cadastrar é da fase 3, então o item fica sem veredito.
- Fase 2: pedido_whatsapp parcial, clientes_fiado parcial.
