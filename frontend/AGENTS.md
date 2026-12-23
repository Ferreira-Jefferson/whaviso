# AGENTS.md: whaviso/frontend

> Vai criar ou mudar tela, componente ou layout? Leia antes [GUIA-UI.md](GUIA-UI.md) e use a biblioteca `src/shared/ui`.

SPA standalone do whaviso (pedidos e gestão de restaurante com atendimento por WhatsApp). Projeto **independente** do backend: React 19 + Vite 7 + TypeScript estrito + Tailwind v4. Não importa `@whaviso/shared`: tem contratos Zod próprios espelhando a `api`.

## Comandos (PowerShell ou Bash)

```bash
npm install          # se postinstall travar: npm approve-scripts esbuild && npm rebuild esbuild
npm run dev          # Vite em 127.0.0.1:5173 (há outro app no ::1 desta máquina; use 127.0.0.1)
npm run typecheck    # tsc --noEmit
npm run lint         # ESLint: fronteiras entre módulos e proibição de travessão
npm test             # vitest
npm run build        # tsc --noEmit && vite build → estáticos em dist/ (deploy via nginx na VPS)
npm run kit:indice   # atualiza o índice do GUIA-UI.md (-- --conferir só confere)
npm run kit:medir    # conta o que foge da biblioteca, por módulo
```

Rode `typecheck`, `lint` e `test` a cada mudança.

## Estrutura (feature-first)

```
src/
├── main.tsx                # entry: fontes + index.css + <App/>
├── app/                    # composição: providers, rotas (arvore.tsx), guards, layouts
│   ├── layouts/            # AppShell (loja) · OperadorShell (console) · PublicLayout · LegalLayout
│   └── kit/                # catálogo /_kit (só em desenvolvimento) e modelos de tela
├── modules/<mod>/          # um slice por área (pedidos, cardapio, clientes, plataforma_*...)
│                           # index.ts (páginas lazy), api.ts, MODULE.md
└── shared/                 # núcleo reutilizável
    ├── contracts/          Zod próprio (espelho do backend; manter em sincronia)
    ├── supabase/           client SÓ-auth (proibido .from()/functions.invoke())
    ├── api_client/         fetch tipado /v1 + Bearer + envelope {error:{code,message}}
    ├── auth/ tenant/       sessão, loja ativa, cargo e permissões
    ├── format/             dinheiro, datas, telefone, rótulos
    └── ui/                 biblioteca única de componentes ("Calmo Editorial")
```

`ls src/modules src/shared` mostra a lista atual.

## Fronteiras (enforçadas no lint)

- **Módulo NUNCA importa outro módulo.** Coordene via `@/shared/*` ou contratos.
- `shared/*` não importa módulos nem `app/*`.
- `app/*` pode importar módulos, `shared` e `app`.
- Elemento de interface genérico nasce em `shared/ui` (regra dos 5 passos do GUIA-UI.md). Composição com regra de um só módulo fica no módulo.
- Cada módulo expõe `index.ts` (páginas lazy → code-splitting) + `MODULE.md`.

## Regras da UI

- Textos com todos os acentos e sem travessão. O lint barra o travessão; `src/app/acentos_telas.test.ts` confere os acentos.
- Dinheiro em **centavos** (int): `MoneyInput` e `MoneyText`, ou `shared/format`. Proibido `parseFloat` de valor.
- Datas de negócio em **America/Sao_Paulo** (`shared/format`). Etapa e agendamento nunca são calculados no cliente.
- Dados 100% via `api` REST com Bearer do Supabase. Supabase só para login.
- Erros no envelope `{ error: { code, message } }` → `ApiError` (`shared/api_client`).

## Design System: "Calmo Editorial"

Tokens no `@theme` de `src/index.css`. Cores, tipografia, peças, modelos de tela e marca: [GUIA-UI.md](GUIA-UI.md).

## Guards

`app/guards.tsx` e os guards vizinhos (`RequireAuth`, `RequireAcessoApp`, `RedirectSeLogado`, `RequireOperador`) decidem o que a tela mostra. A autorização de verdade é da `api`: o guard de frontend é só UX.
