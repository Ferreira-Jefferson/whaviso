# Laboratório de personas

O laboratório roda o whaviso inteiro na sua máquina, isolado do Supabase cloud. Agentes de
persona (`.claude/agents/persona-dono-restaurante.md`) usam o app pela tela, desde o cadastro,
como um dono de restaurante usaria. As fichas das personas ficam em `docs/qa/personas/`.

## O que roda

| Peça | Onde | O que é |
| --- | --- | --- |
| Banco | Docker `whaviso-personas-db`, porta 54399 | Postgres 16 + pgvector, com o shim de auth, as migrations, o seed e `semente_laboratorio.sql` |
| Auth | `auth_local.mjs`, porta 54398 | Imita o Supabase Auth: JWKS, login por id_token do Google, refresh |
| api | porta 3001 | A api real, com `DATABASE_URL` no banco do laboratório |
| front | porta 5173 | O Vite real, com `VITE_SUPABASE_URL` no auth local |
| Navegador | `navegador.mjs`, um processo por persona | Chromium do Playwright com perfil próprio |
| Clientes | `clientes_simulados.mjs` | Faz o papel do canal WhatsApp ou iFood e cria pedidos pela api |

O app não muda. Só o Google e o Supabase Auth são falsos:
- o navegador troca o script do Google (GIS) por um seletor de conta local;
- o auth local emite um JWT ES256 que a api valida pelo JWKS, como em produção.

## Comandos

Rode de dentro de `backend/`, no Git Bash.

1. Suba tudo: `bash scripts/personas/subir.sh`.
   - Para começar do zero: `bash scripts/personas/subir.sh --recriar-banco`.
     Atenção: isso apaga todos os dados do laboratório (personas, lojas, pedidos).
   - O script recria o banco sozinho quando uma migration, o seed ou a semente mudam
     desde a última subida. Assim, a rodada sempre testa com as correções da leva.
     A saída diz a última migration aplicada: confira antes de soltar as personas.
2. Abra o navegador de uma persona:
   `node scripts/personas/navegador.mjs abrir kenji --email kenji@grupokenji.lab --nome "Kenji Moreira"`.
   - Use `--celular` para a tela de celular e `--visivel` para ver a janela.
3. Use a tela: `node scripts/personas/navegador.mjs kenji ver`, `... kenji clicar "Criar loja"`.
   A lista completa sai em `node scripts/personas/navegador.mjs ajuda`.
4. Faça um pedido chegar:
   `node scripts/personas/clientes_simulados.mjs pedido --loja "Kenji Sushi" --origem ifood --cliente "Ana" --telefone "+5511911112222" --modalidade entrega --bairro Pinheiros --itens "Temaki x2"`.
5. Pare tudo: `bash scripts/personas/descer.sh` (o banco continua; `--banco` para o container).

## O ciclo de acesso

O produto só deixa criar conta quem a equipe Whaviso aprovou (`acessos_login`). No laboratório,
a operadora `operadora@whaviso.lab` faz esse passo pela tela `/plataforma/acessos-login`.
Quem entra por convite de um dono não precisa dessa aprovação.

## Estado

Fica em `.claude/personas-qa/estado/` (fora do git):
- `logs/`: auth, api, front e migrations;
- `personas/<persona>/`: perfil do navegador, `fotos/`, `diario.log` dos comandos;
- `caixa-postal/`: recados entre personas (ex.: o link de convite que o dono "manda pelo WhatsApp");
- `compartilhado/`: ids de cada persona para o teste de isolamento.

## Limites

- Sem Meta: conectar número de WhatsApp não completa. Pedidos do WhatsApp vêm do simulador.
- Sem LLM: o atendente e a conversa ao vivo não respondem.
- Sem iFood homologado: a sincronização responde "não integrado". Pedidos do iFood vêm do simulador.
- Sem e-mail: o boas-vindas fica na fila `emails_outbox`.
- O Git Bash converte `/rota` em caminho do Windows. O navegador desfaz isso sozinho.
  Em outros comandos, use `MSYS_NO_PATHCONV=1`.
