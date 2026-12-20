# Diário da Helena, rodada 14, fase 1

- Conta: o navegador abriu logado como helena@, cai em /plataforma/painel, 13 links, sem loja ativa.
- Painel: Lojas ativas 16, Pedidos hoje 48, Cadastro incompleto 12, cartões de atenção presentes. Ok.
- Usuários: 13 contas, aba Equipe Whaviso com 6 pessoas. Ok.
- Logins (r13-001): linhas de convite mostram "Convite de equipe" (5) e "Convite retirado" (3), sem uuid. Passou.
- Resto: "Manual semente por etapa" aparece em 15 linhas (dado de laboratório, texto técnico; P3).
- Fase 1 concluída.

## Fase 2

- Conta: navegador abriu logado como helena@ (Helena Duarte), sem loja ativa. Usei contas de apoio: dono@exemplo.test (loja Pizzaria Exemplo, que tinha de ser aprovado em Logins para entrar), convidado@whaviso.lab.
- Números: abri Conta Exemplo > Pizzaria Exemplo. Pausar pede motivo (botão fica travado sem ele). Depois da pausa o cartão mostra "Motivo: ...", "Pausado por Helena Duarte em 20 de dez de 2026 às 17:17". Reativei. r8v-42 passou. Nota: a tela diz que só mostra metadados, nunca o número. Bom.
- Suporte: o dono abriu chamado, concedeu acesso por 1 dia (expira em 21/12 às 17:20). A fila mostra "Pizzaria Exemplo · Conta Exemplo" (r8v-45 passou). Respondi, abri "Ver conversas da loja". No lado do dono, "O que a equipe leu" lista "Helena Duarte · Leu as conversas 20/12/2026 17:20" (r8v-39 passou). Dono revogou, e a Helena viu "Sem acesso assistido ativo". Esta loja não tinha conversas: a leitura de uma conversa específica não foi exercitada.
- Cobrança: a nova assinatura com plano Essencial reabre com o Plano Essencial e valor R$ 89,90 (r8v-46 passou). Cancelei a assinatura de teste da minha conta Teste R12 Helena no fim. Com convidado@whaviso.lab, /plataforma/cobranca mostra "Sem permissão. O seu cargo no console não dá acesso a esta área. Peça a um administrador da plataforma." (l11-cobranca-403 passou).
- Funil: novo prospecto com telefone. A ficha mostra "+55 ** *****-4321" e o botão "Mostrar número" ("Este acesso fica registrado"). Lista também mascarada. Agenda vazia ok. r8v-40 passou.
- Evals: suites, execuções, comparar, progressão, todas vazias e com texto claro. Criei suite e executei: falhou com `suite_sem_casos` e não há onde cadastrar casos (helena-r14-001, P2).
- Sem reload sozinho do Vite durante a fase.
- Fase 2: concluída. Dados de teste que ficaram: prospecto "Cantina Teste R14", "Suite teste r14 Helena", chamado de teste, acesso de login aprovado para dono@exemplo.test (a tentativa de revogar não registrou na tela).
