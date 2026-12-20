---
id: marcos-r14-001
severidade: P2
persona: marcos
fase: Fase 3 (fim)
rota: /pedidos
lente: Persona
status: novo
---

# Menu e aviso de acesso só mudam depois de recarregar a página

1. **O que eu queria fazer**: trabalhar normalmente depois que a dona mudou o meu cargo ou tirou o meu acesso, sem entrar de novo.
2. **O que aconteceu**: a dona rebaixou o Marcos de gerente a atendente. Com a página aberta, o menu continuou de gerente (Relatórios, Acessos, Canais, Contas a pagar) por mais de 8 segundos. Ao clicar em Relatórios, a tela abriu com "Relatórios restritos" e 3 erros 403 no console. Só depois de apertar F5 o menu virou o de atendente. Na remoção aconteceu igual: sem recarregar, as telas mostram "Sem permissão. O seu cargo não dá acesso a esta tela", com a loja ainda no topo e o menu cheio. Só depois de F5 aparece "Você não tem mais acesso a esta loja" (esse aviso da correção r8v-18 está certo).
3. **Passos**:
   1. Marcos logado em /pedidos. A dona rebaixa o Marcos (PATCH de papel pela sonda da dona, a tela de acessos não oferece essa ação, ver marcos-r14-002).
   2. Marcos espera 8 s, olha o menu, clica em Relatórios.
   3. Marcos aperta F5 e vê o menu novo.
   4. A dona toca em "Tirar acesso" no Marcos. Marcos clica em Pedidos sem recarregar, vê "Sem permissão"; com F5, vê o aviso de remoção.
4. **Evidência**: fotos `rebaixado-relatorios`, `removido` e `removido-recarregado` em `.claude/personas-qa/estado/personas/marcos/fotos/`. Console: `HTTP 403 GET /v1/relatorios/dimensoes`, `HTTP 403 POST /v1/relatorios/vendas`.
5. **Por que isso pesa para mim**: se a dona me rebaixa no meio do turno, continuo vendo botões que não funcionam. Quem foi removido lê "o seu cargo não dá acesso" e acha que é erro de configuração, não que foi tirado da loja.
6. **Sugestão**: ao receber 403 por cargo, atualizar as permissões e o menu na hora. Se a conta perdeu o acesso à loja, mostrar o aviso de remoção direto, sem precisar recarregar.
7. **Hipótese técnica**: as permissões ficam em cache da sessão (consulta `/acessos/minhas`) sem invalidar no 403. Não verifiquei o código.
