# Diário da Helena, rodada 18 (20/12/2026), fase 3

- Abri o navegador como Helena (admin). Menu só do console, 13 links.
- LGPD: busquei "Cida". A lista Conta agora mostra "Nome: lojas". As 4 contas: "Marmitaria da Cida: Marmitaria da Cida, Quentinhas da Cida", "...: Loja teste troca, Marmitaria da Cida" e duas iguais "Marmitaria da Cida: Marmitaria da Cida". Três de quatro se distinguem. As duas iguais seguem sem diferença na opção. Ao escolher uma, o campo Loja mostra só "Marmitaria da Cida". Concluída: item r17-001 verificado, resíduo vira P3 (helena-r18-001).
- Grade de acessos: liguei "Convidado: Cadastrar usuário", Salvar. Recarreguei: persistiu. O banco registrou `plataforma.acesso_alterado` (de false para true, papel convidado, quem alterou). Desliguei de volta e o segundo evento (de true para false) apareceu. Concluída.
- Outro papel: entrei como suporte (suporte@whaviso.lab). Menu: Painel, Usuários, Números, Templates, Suporte, Cobrança. /plataforma/acessos mostra "Acesso restrito ao admin". /plataforma/cobranca abre (grade permite). /plataforma/lgpd abre o formulário mesmo sem permissão (menu não mostra o link). A api nega a ação (403 "Sem permissão para esta ação"). Pela sonda, GET /pedidos dá 403. Registrado como P3 (helena-r18-002).
- Fim: Painel, Usuários, Acessos, Logins, Configurações e LGPD abrem sem erro de console (erros 404 só da minha sonda em rota que não existe).
- Fase 3: lgpd, grade_acessos, papeis_console e fim concluídas.
