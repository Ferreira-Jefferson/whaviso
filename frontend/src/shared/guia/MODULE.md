# guia (shared)

## Propósito
Ensina a usar o painel sobre a tela real. Começa desligado. A pessoa liga em **Guia**, no topo.

- **Pergunta:** busca por palavras (`busca.ts`), sem IA. Acha o passo a passo ou a tela.
- **Explorar:** marca as partes da tela. O toque explica e não executa.
- **Passo a passo:** destaca um botão por vez, inclusive dentro de janelas. Quem confirma é a pessoa.
- **Manual:** `public/manual-whaviso.pdf`, com os mesmos textos.

## Como incluir uma tela
1. Crie `conteudo/<tela>.ts` e acrescente a tela em `catalogo.ts` e em `TelaGuia`.
2. Marque os elementos com `data-guia="<tela>.<parte>"` (no `StatCard`, a prop `guia`).
3. Rode `npm run manual:pdf` e inclua o PDF e `scripts/manual.sha256` no commit.

## Texto (português simplificado, no espírito da ASD-STE100)
- Uma instrução por frase, com até 20 palavras. O teste confere o tamanho.
- Verbo no comando: Toque, Digite, Confira.
- O nome do botão é igual ao da tela.
- Cada parte diz o que é e quando usar.

## Regras
- O Guia nunca aciona um botão pela pessoa.
- O cargo só vê o que pode: a permissão da tarefa e as telas do menu vêm do `AppShell`.
- `catalogo.test.ts` falha se uma marca some da tela ou fica sem texto. `src/app/manual.test.ts` falha se o PDF fica velho.
