-- Acentua os rótulos das permissões (relatório patricia-r3-004: textos sem acento persistem).
-- O rótulo aparece na tela de Acessos e vem desta tabela. Só muda texto: chave, escopo, ordem e a
-- grade ficam como estão. Idempotente. Paridade com apps/api/src/shared/tenant/catalogo.ts conferida por teste.

update public.permissoes set rotulo = 'Ver usuários (contas e fichas)' where chave = 'usuarios_plataforma:ver';
update public.permissoes set rotulo = 'Cadastrar usuário (nova conta ou vínculo a loja existente)' where chave = 'usuarios_plataforma:criar';
update public.permissoes set rotulo = 'Gerir catálogo de planos' where chave = 'planos:gerir';
update public.permissoes set rotulo = 'Ver o painel de métricas (não afeta a entrada no console)' where chave = 'painel:ver';
update public.permissoes set rotulo = 'Ver a central de evals (suites, casos e execuções)' where chave = 'evals:ver';
update public.permissoes set rotulo = 'Gerir suites e casos e disparar execuções de evals' where chave = 'evals:rodar';
update public.permissoes set rotulo = 'Ver números de WhatsApp das lojas (todas as contas)' where chave = 'numeros_plataforma:ver';
update public.permissoes set rotulo = 'Conectar, pausar e reconectar números de qualquer loja' where chave = 'numeros_plataforma:gerir';
update public.permissoes set rotulo = 'Responder chamados e abrir sessão de acesso assistido' where chave = 'suporte_plataforma:atender';
update public.permissoes set rotulo = 'Configuração geral da loja (onboarding)' where chave = 'loja:gerir';
update public.permissoes set rotulo = 'Ver relatórios e métricas' where chave = 'relatorios:ver';
update public.permissoes set rotulo = 'Gerir clientes e endereços' where chave = 'clientes:gerir';
update public.permissoes set rotulo = 'Ver promoções' where chave = 'promocoes:ver';
update public.permissoes set rotulo = 'Gerir promoções' where chave = 'promocoes:gerir';
update public.permissoes set rotulo = 'Ver cardápio' where chave = 'cardapio:ver';
update public.permissoes set rotulo = 'Gerir cardápio (estrutura, grupos, ficha técnica, importação)' where chave = 'cardapio:gerir';
update public.permissoes set rotulo = 'Ligar e desligar itens e opções do cardápio' where chave = 'cardapio:disponibilidade';
update public.permissoes set rotulo = 'Ver base de conhecimento, avaliação e feedback' where chave = 'conhecimento:ver';
update public.permissoes set rotulo = 'Curar base de conhecimento, avaliação e feedback' where chave = 'conhecimento:gerir';
update public.permissoes set rotulo = 'Operar comandas (abrir, lançar, fechar)' where chave = 'salao:operar';
update public.permissoes set rotulo = 'Gerir mesas do salão' where chave = 'salao:gerir';
update public.permissoes set rotulo = 'Ver caixa e relatório de fechamento' where chave = 'caixa:ver';
update public.permissoes set rotulo = 'Ver horários, agendamento e exceções' where chave = 'disponibilidade:ver';
update public.permissoes set rotulo = 'Gerir horários, agendamento e exceções' where chave = 'disponibilidade:gerir';
update public.permissoes set rotulo = 'Ver números de WhatsApp' where chave = 'numeros_whatsapp:ver';
update public.permissoes set rotulo = 'Conectar, pausar e reconectar números de WhatsApp' where chave = 'numeros_whatsapp:gerir';
update public.permissoes set rotulo = 'Ver chave Pix e cobranças' where chave = 'pagamentos:ver';
update public.permissoes set rotulo = 'Gerir chave Pix e cobranças (criar, conciliar, cancelar)' where chave = 'pagamentos:gerir';
update public.permissoes set rotulo = 'Ver configuração de despacho' where chave = 'roteirizacao:ver';
update public.permissoes set rotulo = 'Operar roteirização (sugerir, aceitar, reordenar)' where chave = 'roteirizacao:operar';
update public.permissoes set rotulo = 'Configurar despacho e geocodificar endereços' where chave = 'roteirizacao:gerir';
