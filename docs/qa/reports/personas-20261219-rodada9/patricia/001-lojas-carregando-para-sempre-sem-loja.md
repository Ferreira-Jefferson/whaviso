---
id: patricia-r9-001
severidade: P1
persona: patricia
fase: loja
rota: /lojas
lente: Persona
status: novo
---

# A tela Lojas fica em "Carregando" para sempre quando a conta ainda não tem loja

## O que eu queria fazer
Entrei pela primeira vez, a operadora me aprovou e a tela disse "Nenhuma loja definida". Cliquei em "Criar loja" para cadastrar a Fornada.

## O que aconteceu
A tela abre em /lojas?novo=1 e mostra só um círculo girando ("Carregando"). Esperei 30 segundos, recarreguei, abri em outra aba, saí e entrei de novo, e usei um navegador com perfil novo: o círculo nunca sai. Não há erro no console, nenhuma requisição pendente e nenhum erro HTTP. O menu só tem "Lojas" e não existe outro caminho para criar a loja. Sem loja não há como seguir com nenhuma etapa da configuração.

## Passos
1. Operadora aprova patricia@fornadadoceria.lab em /plataforma/acessos-login.
2. Entrar com o Google como Patrícia (conta nova, sem loja). Aparece "Nenhuma loja definida".
3. Clicar em "Criar loja". A URL vira /lojas?novo=1.
4. Esperar. Repetir com `ir /lojas`, recarregar, aba nova, perfil novo (`patricia-x`).

## Evidência
- `ver`: `main: status "Carregando"`, sem erros novos.
- HTML do main após 23 s: `<span role="status" aria-label="Carregando" ... size-6>` dentro de `flex justify-center py-16 text-salvia` (o spinner da guarda de rota).
- `sonda-api GET /lojas` responde 200 `{"itens":[]}`; `GET /acessos/minhas` responde 200 `{"por_loja":{}}`.
- Foto: `.claude/personas-qa/estado/personas/patricia/fotos/6781486-carregando.png`.

## Por que isso pesa para mim
Sou dona nova: no primeiro minuto não consigo cadastrar a minha loja. Para mim o produto está quebrado e eu desistiria ali. É o primeiro passo de todo cliente.

## Sugestão
A tela Lojas precisa abrir sem loja e mostrar o cadastro da primeira loja, como já fazia nas rodadas anteriores.

## Hipótese técnica
`frontend/src/app/permissoes_loja.ts:19`: `if (!data || !lojaAtiva) return { granted: null, carregando: !isError, ... }`. Sem loja ativa, `useMinhasPermissoes(false)` não roda, `data` fica vazio e `carregando` vale true para sempre. `RotaGuardada.tsx:13` (rota `lojas` tem `permissaoQualquer`) então mostra o spinner. Regressão do commit fe340fff (leva 11, L11A). Falta tratar "sem loja ativa" como "não carregando" (ou liberar rotas de `ROTAS_SEM_LOJA`).
