---
id: cida-r9-001
severidade: P1
persona: cida
fase: Primeiro acesso
rota: /lojas
lente: Persona
status: novo
---

1. **O que eu queria fazer**: entrei com o Google, a moça da operadora me liberou, apertei "Criar loja" para cadastrar a minha marmitaria.

2. **O que aconteceu**: o botão "Criar loja" leva a `/lojas?novo=1` e a tela fica só com o círculo de "Carregando" para sempre. Recarregar e abrir `/lojas` direto dá o mesmo. Sem erro na tela e sem erro no console. Não existe outro caminho para criar a primeira loja: sem loja, as outras telas só mostram "Nenhuma loja definida" com o mesmo botão.

3. **Passos**
   1. Operadora aprova `cida@marmitariadacida.lab` em `/plataforma/acessos-login`.
   2. Cida entra com o Google (celular) e cai em `/pedidos` com "Nenhuma loja definida".
   3. `clicar "Criar loja"` leva a `/lojas?novo=1`.
   4. `ver` repete `main: status "Carregando"`, mesmo depois de 8 s e depois de recarregar.

4. **Evidência**
   - `ver`: `main: - status "Carregando"` em `/lojas?novo=1` e em `/lojas`.
   - `sonda-api GET /lojas` responde 200 `{"itens":[]}`; `GET /conta` responde 403 `sem_conta`.
   - Um script Playwright com o perfil da Cida mostra: sem erro de console, sem requisição com falha, e a página `Lojas.tsx` nunca é pedida ao Vite.
   - Fotos: `.claude/personas-qa/estado/personas/cida/fotos/*-carregando.png`.

5. **Por que isso pesa para mim**: eu não consigo abrir a minha loja. Fico parada no primeiro passo e acho que o sistema quebrou. Desisto no primeiro dia.

6. **Sugestão**: o botão "Criar loja" deve abrir o cadastro da primeira loja de quem ainda não tem nenhuma.

7. **Hipótese técnica**: `frontend/src/app/RotaGuardada.tsx:12` espera a grade de permissões para a rota `lojas` (tem `permissaoQualquer`, `frontend/src/app/rotas.ts:102`). Em `frontend/src/app/permissoes_loja.ts:19`, sem `lojaAtiva` o hook devolve `carregando: !isError` e a consulta `useMinhasPermissoes(lojaAtiva != null)` nunca roda. A guarda fica no spinner para sempre. `ROTAS_SEM_LOJA` (`rotas.ts:142`) lista `lojas`, mas a guarda não parece usá-lo. O commit `fe340fff` (16/12/2026) introduziu a guarda.
