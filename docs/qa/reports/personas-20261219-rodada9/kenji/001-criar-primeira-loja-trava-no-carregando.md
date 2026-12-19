---
id: kenji-r9-001
severidade: P1
persona: kenji
fase: Primeiro acesso (trilha: loja)
rota: /lojas?novo=1
lente: Persona
status: novo
---

## O que eu queria fazer
Entrei pela primeira vez, vi "Nenhuma loja definida" e cliquei em "Criar loja" para cadastrar o Kenji Sushi Bar.

## O que aconteceu
A tela abre em /lojas?novo=1 e fica só com o círculo de "Carregando", para sempre. O formulário de nova loja nunca aparece. Não há erro na tela nem no console. Recarregar, abrir a rota em outra aba e entrar num perfil de navegador novo dão o mesmo resultado. Sem a primeira loja, o resto do app (cardápio, horários, zonas) só mostra "Nenhuma loja definida". O dono novo não tem outro caminho para criar a loja.

## Passos
1. Aprovar kenji@grupokenji.lab em /plataforma/acessos-login (operadora).
2. Entrar com o Google como Kenji. A tela cai em /pedidos com "Nenhuma loja definida".
3. Clicar em "Criar loja" (ou abrir /lojas direto).
4. Esperar 30 s. `ver` mostra só `main: status "Carregando"`.

## Evidência
- Foto: `.claude/personas-qa/estado/personas/kenji/fotos/6850241-lojas-carregando.png`
- `ver` em /lojas: `- main: - status "Carregando"` (sem heading, sem botão), sem erro novo.
- `sonda-api GET /lojas` devolve HTTP 200 `{"itens":[]}`: a api responde, a tela é que não sai do spinner.
- Todos os módulos de /lojas respondem 200 no Vite (conferi um por um), então não é falha de carga do código.
- /pedidos, /onboarding, /equipe e /motoboys abrem normal, com "Nenhuma loja definida".

## Por que isso pesa para mim
Não consigo nem começar. É o primeiro clique depois do login e o app não me deixa criar a loja. Um dono novo desiste aqui.

## Sugestão
Sem loja ativa, a tela Lojas tem de abrir direto com o formulário "Nova loja", como já fazia.

## Hipótese técnica
`frontend/src/app/RotaGuardada.tsx:12-20` mostra o spinner enquanto `usePermissoesLoja().carregando` for verdadeiro. Em `frontend/src/app/permissoes_loja.ts:19` a consulta de permissões só liga com loja ativa (`useMinhasPermissoes(lojaAtiva != null)`), e sem loja `data` fica vazio e `carregando = !isError` fica `true` para sempre. A rota `lojas` tem `permissaoQualquer` (`frontend/src/app/rotas.ts:102`), então a guarda segura a tela. Entrou no commit fe340fff (16/12/2026, "rota sem permissão mostra Sem permissão"). Correção provável: sem loja ativa, `carregando` é falso e a guarda deixa abrir.
