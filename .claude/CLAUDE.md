# marketing-generator
- **marketing-generator** (`.claude/skills/marketing-generator/SKILL.md`) - gera criativos e copy de divulgação (Facebook/Instagram) por pilar de conteúdo. Trigger: `/marketing-generator`
When the user types `/marketing-generator`, invoke the Skill tool with `skill: "marketing-generator"` before doing anything else.

# deploy
- **deploy** (`.claude/skills/deploy/SKILL.md`) - release de produção ponta a ponta: migrations no Supabase cloud + deploy na Hostinger (GitHub Action na main) + validação + volta pra development. Trigger: `/deploy` (ou "faça o deploy", "publicar", "subir pra produção", "release")
When the user types `/deploy`, or asks to deploy/publish/release to production ("faça o deploy", "publicar", "subir pra produção"), invoke the Skill tool with `skill: "deploy"` before doing anything else.

# chrome-qa-loop
- **chrome-qa-loop** (`.claude/skills/chrome-qa-loop/SKILL.md`) - loop de QA exploratório sobre o app rodando de verdade num Chrome real (via Chrome DevTools MCP), com 4 lentes (QA/Product/Engineering/Security), grounding em `docs/pivot/`, 1 relatório md por achado, triage via Grep/Glob. Trigger: `/chrome-qa-loop` (ou "qa loop", "explorar o app", "testar o app rodando", "chrome qa")
When the user types `/chrome-qa-loop`, or asks to explore/QA/test the running app in the browser ("qa loop", "explorar o app", "testar o app rodando"), invoke the Skill tool with `skill: "chrome-qa-loop"` before doing anything else.

# testes
- **testes** (`.claude/skills/testes/SKILL.md`) - como rodar e escrever testes no backend (vitest + Postgres): loop rápido (test:changed), suíte cheia, gate, e o padrão obrigatório de teste de integração (banco por worker, pools via test-support, isolamento por cenário). Trigger: `/testes` (ou "rodar testes", "testes lentos", "escrever teste", "teste de integração")
When the user types `/testes`, or asks to run/write/fix tests in the backend ("rodar testes", "testes lentos", "escrever teste", "teste de integração"), invoke the Skill tool with `skill: "testes"` before doing anything else.

# tela-nova
- **tela-nova** (`.claude/skills/tela-nova/SKILL.md`) - roteiro para criar ou mudar tela, componente ou layout do frontend com a biblioteca única de `shared/ui` e o guia [frontend/GUIA-UI.md](../frontend/GUIA-UI.md). Trigger: `/tela-nova` (ou "criar tela", "nova tela", "ajustar o layout")
When the user types `/tela-nova`, or asks to create or change a screen, component or layout in the frontend, invoke the Skill tool with `skill: "tela-nova"` before doing anything else.
