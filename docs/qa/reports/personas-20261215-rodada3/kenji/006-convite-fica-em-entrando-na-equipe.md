---
id: kenji-r3-006
severidade: P1
persona: kenji
fase: Dar acesso à Larissa (gerente)
rota: /convite/<token>
lente: Persona
status: novo
---

# O link do convite aceita a gerente, mas a tela fica em "Entrando na equipe..." para sempre

1. **O que eu queria fazer**: a Larissa abre o link que mandei, entra com o e-mail dela e cai no painel do sushi.
2. **O que aconteceu**: a Larissa entrou com o Google e a tela mostrou "Entrando na equipe..." com o indicador "Carregando". Esperei mais de 15 segundos e nada mudou. Ao recarregar, o app tenta aceitar de novo e a api responde `HTTP 409 {"error":{"code":"convite_ja_aceito","message":"Convite ja utilizado"}}`; a tela continua em "Entrando na equipe...", sem mensagem. O acesso dela já estava criado: ao abrir `/pedidos` à mão, ela entrou no sushi, só com a loja dela.
3. **Passos**
   1. Dono: Acessos > Convidar > larissa@grupokenji.lab, Gerente da loja, só Kenji Sushi Bar > Criar convite (link copiado).
   2. Outro navegador: abrir o link, "Continuar com Google" como a Larissa.
   3. Esperar. Recarregar a página.
4. **Evidência**: foto `.claude/personas-qa/estado/personas-rodada3/kenji-gerente/fotos/4297809-convite.png` (só o texto "Entrando na equipe..."). Erro cru visível ao `ver` só no console: o 409 acima.
5. **Por que pesa**: a Larissa acha que o convite quebrou e me liga. Só saiu dali porque digitei outro endereço. Se ela clica no link de novo, vê o mesmo vazio.
6. **Sugestão**: depois de aceitar, levar para o painel. Se o convite já foi usado e a pessoa já tem acesso, também levar para o painel; se não tem, mostrar "Este convite já foi usado. Peça um novo ao dono."
7. **Hipótese técnica**: a página de convite não navega após o aceite (ou não trata o 409), e o estado de carregamento nunca termina.
