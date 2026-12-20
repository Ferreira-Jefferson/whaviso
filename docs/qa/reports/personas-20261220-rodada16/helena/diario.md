# Diário da Helena, rodada 16, fase 2

- Navegador reaberto (perfil novo), entrei como helena@: menu só do console.
- Evals > Suites: Executar da linha anunciado "Executar Suite r15 Helena" e "Executar Suite teste r14 Helena". Corrigido (r15-001 ok).
- Casos de Suite r15 Helena: o Executar do painel também leva o nome. Ele abre "Nova execução" com a suite já escolhida e Loja-alvo "Nome (código X)".
- Comparar e Progressão abrem. Sem reload sozinho do Vite.
- Números: contas com código; conta abre as lojas. Observação de laboratório: ao abrir a conta Kenji, a lista traz uma loja "Tempero da Vó Lurdes" (dado de teste misturado, não investigado).
- Suporte: fila com filtros e o chamado da r14. Cobrança: Faturas, Assinaturas, Rotinas. Funil: quadro por etapa. Tudo abre sem erro.
- Fase 2: concluída, 5 etapas marcadas r16.

# Fase 3, rodada 16

- Entrei como helena@ (Painel do console). Menu com 13 itens.
- LGPD: criei cliente de teste na Marmitaria da Cida (conta cida-r12), com pedido e observação. Como o atendente com LLM não existe no laboratório, semeei no banco uma mensagem de saída e um payload de envio citando nome e endereço. Anonimizei pela tela (conta, loja, telefone, motivo, confirmação). Mensagem verde "Cliente anonimizado. 1 endereço(s) limpo(s) e 1 pedido(s) mantido(s)." Resultado no banco: entrada, saída e payload viram "[removido (LGPD)]". Observação do pedido vazia. helena-l12-lgpd-saida, l11 e r8v-44 verificados.
- Observação: a lista "Conta" mostra 4 contas com o nome "Marmitaria da Cida" iguais (dado de laboratório); a Helena não distingue qual é qual (P3).
- Acessos: liguei "Convidado: Ver assinaturas e faturas", Salvar, efeito na hora; evento plataforma.acesso_alterado com de/para. Revertido.
- Papéis: convidado@ em outro navegador viu Painel, Usuários e Cobrança, sem Planos. /plataforma/planos mostra "Sem permissão". helena-r8v-38 verificado. Cobrança some depois de reverter.
- Fim: Configurações abre sem erro. Fase 3 concluída, 4 etapas marcadas r16. Sem reload do Vite.
