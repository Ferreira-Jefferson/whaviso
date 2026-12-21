---
name: deploy
description: "Faz o release de produção do whaviso de ponta a ponta: aplica as migrations pendentes no Supabase cloud, dispara o deploy na Hostinger (GitHub Action na branch main), valida que tudo subiu (SPA, api, serviços) e volta o repo para a branch development. Use quando o usuário pedir 'faça o deploy', 'deploy', 'publicar', 'subir pra produção', 'colocar no ar' ou 'release'."
---

# deploy

Orquestra o release de produção inteiro do whaviso, na ordem certa, e valida o
resultado. `main` é o que está no ar; `development` é o trabalho do dia a dia.
A fonte de verdade da infra é [deploy/CICD.md](../../../deploy/CICD.md) e as
memórias [[whaviso-cicd]], [[whaviso-dev-db]], [[whaviso-infra-deploy]]; leia sob
demanda, esta skill é o roteiro de execução.

## Quando usar

Quando o usuário pedir "faça o deploy", "deploy", "publicar", "subir pra produção",
"colocar no ar" ou "release".

## Princípios (não furar)

- **Ordem: Supabase ANTES do código.** O código novo pode depender do schema novo;
  aplicar a migration no cloud primeiro evita api 500 / "coluna não existe" (ver a
  LIÇÃO em [[whaviso-dev-db]]). Migration é aditiva/idempotente neste projeto.
- **Nunca deployar com o gate vermelho.** O deploy na Hostinger só roda se o gate
  passar; não force.
- **Nunca logar nem ecoar segredos:** `SUPABASE_PASSWORD`, connection strings com
  senha, conteúdo da chave de CI. Ao mostrar uma URL de conexão, mascare a senha
  (`sed -E 's#:[^:@/]+@#:REDACTED@#'`).
- **Passo a passo, confirmando nos pontos de não-retorno.** Push na `main` = publicar
  em produção: confirme com o usuário antes (uma confirmação só, citando o que vai:
  commits, migrations pendentes e o push na `main`). Depois do "sim", não pergunte de
  novo sobre as migrations. Ver [[feedback-cadencia-passo-a-passo]].
- **Sem travessão** em nenhum texto/commit; **nenhuma IA como autor/co-autor** de commit.
- **Ao concluir, volte o repo para `development`** (passo final, obrigatório).

## Pré-requisitos (já configurados nesta máquina)

- `backend/.env` com `SUPABASE_PASSWORD` (senha do banco cloud, pooler session).
  **Se o arquivo faltar, ele existe no cofre:** `C:\Users\Lenovo\Documents\envs-vault`.
  O `manifest.tsv` diz o destino de cada `env-NN.txt` (o do backend é o `env-27.txt`).
  Copie para `backend/.env` e siga. Não pergunte ao usuário e não conclua que a senha não existe.
- Deploy automático de pé: chave de CI no VPS + 3 secrets no GitHub
  (`DEPLOY_SSH_KEY`, `DEPLOY_HOST`, `SSH_KNOWN_HOSTS`). Detalhes em deploy/CICD.md.
- `gh` (GitHub CLI) instalado e **autenticado** nesta máquina (`gh auth status` deve
  dizer "Logged in as Ferreira-Jefferson"). Em terminais novos o `gh` está no PATH;
  se algum shell não achar, chame pelo caminho completo
  `"/c/Program Files/GitHub CLI/gh.exe"`. Com o `gh`, a skill **dispara e verifica o
  deploy sozinha** (lê o run pelo Actions). Fallback sem `gh`: push na `main` +
  validação por curl + pedir ao usuário que olhe a aba Actions e reporte.

## Passo 1: Diagnóstico (o que precisa ir?)

**Trava: árvore limpa, antes de tudo (inclusive antes das migrations).**
Atenção: a migration sobe para o cloud mesmo sem commit. O código que usa a migration
precisa estar na `main`, ou a produção roda um schema que o código não suporta.

- Rode `git -C <raiz> status --porcelain`. A saída precisa vir vazia.
- Saída não vazia? Pare. Commite o que é do trabalho. Ignore (`.gitignore`) o que é
  entrega ou arquivo gerado. Só então siga.
- Nunca publique com mudança fora de commit. Nunca use `git push origin development:main`
  para contornar a árvore suja.

Levante o estado antes de mexer em nada:

- **Git:** branch atual, `development` está à frente da `main`? Há mudança não
  commitada? (`git -C <raiz> status -sb`, `git log --oneline origin/main..development`).
- **Supabase:** há migration pendente no cloud? (passo 2, com `--dry-run`).

Decida o escopo:
- **Só migration mudou** (nenhum código novo): faça o passo 2 e PARE. Os serviços
  já apontam pro cloud, a mudança de schema fica viva sem redeploy (ver [[whaviso-dev-db]]).
- **Só código mudou** (nada pendente no cloud): pule o passo 2, vá pro passo 3.
- **Ambos:** passo 2, depois passo 3.

## Passo 2: Supabase (migrations no cloud)

Rode **de dentro de `backend/`** (senão `. ./.env` não acha o arquivo, a senha sai
vazia e dá SASL auth fail). Primeiro o dry-run para ver o que subiria:

```bash
cd backend
set -a; . ./.env; set +a
npx --yes supabase db push --db-url "$SUPABASE_DB_URL" --dry-run
```

- **`SUPABASE_DB_URL` vive em `backend/.env`** (gitignored): role `postgres`, session
  pooler 5432, projeto do cloud atual. O skill nao embute ref/host/senha, para nao
  desatualizar quando o projeto mudar (ja aconteceu: ref e regiao antigos ficaram no
  texto). Se faltar essa var no `.env`, monte-a com o ref do `SUPABASE_URL` e a
  `SUPABASE_PASSWORD`, no host do session pooler da regiao do projeto.
- **Pooler SESSION porta 5432** (não a 6543, que é transaction, do runtime). O host
  direto `db.<ref>.supabase.co` é IPv6-only e não conecta desta máquina.
- Se o dry-run lista migrations pendentes, **aplique sem perguntar** (sem `--dry-run`,
  com `--yes`). Motivo: o código que vai para a `main` depende delas; sem a migration o
  deploy sobe quebrado. O "sim" ao deploy já cobre as migrations. Só pare se o dry-run
  falhar. Diga no resumo quais migrations subiram. `db push` aplica **todas** as
  pendentes em ordem.
- Se não há pendentes: reporte "cloud já está em dia" e siga.
- `db push` **não roda o seed**. Dados de catálogo (planos etc.) têm que estar em
  migration como UPSERT idempotente, nunca no `seed.sql`.

## Passo 3: Hostinger (código, via GitHub Action)

O deploy na Hostinger é a Action disparada por push na `main` (ou por
`workflow_dispatch`). Há código novo a publicar:

```bash
git -C <raiz> push origin development          # antes da main: a development remota fica alinhada
git -C <raiz> checkout main
git -C <raiz> pull --ff-only origin main
git -C <raiz> merge --ff-only development      # development -> main, fast-forward
git -C <raiz> push origin main                 # dispara gate + deploy
```

Nunca use `--force`. Push recusado por histórico divergente: pare e relate.

(Alternativa idiomática: abrir PR `development -> main` no GitHub.) **Confirme com o
usuário antes do push na `main`**, é o ato que publica em produção.

Forçar re-deploy do mesmo código (sem commit novo): disparar `workflow_dispatch`
(botão "Run workflow" na Action, branch `main`, ou `gh workflow run cicd.yml --ref main`).

Acompanhar o run (com `gh`, caminho padrão): pegue o run do commit que acabou de
subir, espere terminar e leia os jobs:

```bash
RID=$(gh run list -R Ferreira-Jefferson/whaviso -b main -L 1 --json databaseId,headSha -q '.[0].databaseId')
gh run watch "$RID" -R Ferreira-Jefferson/whaviso --exit-status   # bloqueia ate terminar; exit !=0 se falhou
gh run view  "$RID" -R Ferreira-Jefferson/whaviso                 # mostra os 2 jobs + conclusao
```

Confira que o `RID` é do commit recém-empurrado (campo `headSha`); logo após o push o
run pode levar uns segundos pra registrar. Se o shell não achar `gh`, use o caminho
completo `"/c/Program Files/GitHub CLI/gh.exe"`. O deploy só roda se o gate ficar verde.

Fallback sem `gh`: peça ao usuário pra acompanhar em
`https://github.com/Ferreira-Jefferson/whaviso/actions` (run da `main`) e reportar
o status dos 2 jobs.

## Passo 4: Validação (no fim, sempre)

Confirme o resultado vivo (passa por Cloudflare -> VPS, alcançável do PC):

```bash
curl -sS -m 20 -o /dev/null -w "spa=%{http_code}\n" https://whaviso.com
curl -sS -m 20 https://api.whaviso.com/healthz    # espera {"ok":true,"servico":"api"}
```

- SPA deve dar `200`; healthz deve dar `{"ok":true,"servico":"api"}`.
- Faça o curl **depois** do `gh run watch` terminar (não no meio do deploy). O
  `--exit-status` já diz se o run passou; confirme os 2 jobs com `gh run view`.
- Emita um resumo claro **PASS/FAIL** do que foi aplicado (migrations) e publicado (código).

Se o job de deploy falhar, reproduza o deploy do PC com a chave de CI para ver o log
inteiro e diagnosticar (roda o mesmo comando forçado = `deploy.sh`):

```bash
ssh -i ~/.ssh/whaviso_ci -o IdentitiesOnly=yes deploy@<IP de origem>
```

O `<IP de origem>` é o mesmo do secret `DEPLOY_HOST`; **não versione esse IP** (some
do Cloudflare-hiding). Se não souber, peça ao usuário.

## Passo 5: Voltar para a development (obrigatório)

Ao concluir, deixe o repo pronto pro próximo trabalho:

```bash
git -C <raiz> checkout development
git -C <raiz> merge --ff-only main     # mantem development = estado publicado (no-op se ja igual)
```

Confira o alinhamento. A `development` local, a `origin/development` e a `origin/main`
precisam apontar para o mesmo commit:

```bash
git -C <raiz> fetch origin
git -C <raiz> rev-parse development origin/development origin/main   # 3 hashes iguais
git -C <raiz> status --porcelain                                     # saída vazia
```

Hash diferente ou saída não vazia: o deploy não terminou. Corrija antes de reportar.

## Sintomas conhecidos

- Front "Não foi possível carregar os planos" / api 500 em `GET /v1/billing/planos`
  → migration de catálogo não aplicada no cloud. Fix: passo 2.
- `gate` vermelho → não deploya. Corrija na `development`, valide, repita.
- SASL auth fail no `db push` → rodou fora de `backend/` (senha vazia) ou usou a
  porta errada do pooler (use a **5432** session).
