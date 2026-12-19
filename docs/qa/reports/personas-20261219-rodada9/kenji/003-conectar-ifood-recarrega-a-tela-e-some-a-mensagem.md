---
id: kenji-r9-003
severidade: P2
persona: kenji
fase: Canais
rota: /canais
lente: Persona
status: novo
---

## O que eu queria fazer
Conectar o iFood do Kenji Sushi Bar: colar a credencial, o código da loja e o apelido, e clicar em "Conectar". Se não der, quero ler o motivo e saber o que fazer.

## O que aconteceu
Logo depois do clique, a janela mostra em vermelho: "Este canal ainda não foi liberado para a sua conta, então nada foi guardado. Fale com o suporte do Whaviso para liberar." Cerca de 1 segundo depois a tela inteira vira um círculo de carregando e volta em Canais, na aba "Números de WhatsApp". A janela some, o que eu digitei se perde, e o aviso só dá para ler se eu bater o olho a tempo. Repeti 3 vezes e deu igual. O iFood continua "Não conectado".

## Passos
1. Entrar em /canais, aba "Canais", e clicar em "Conectar" do iFood.
2. Preencher "Credencial de acesso" (25 caracteres), "Identificação da loja no canal" e "Apelido".
3. Clicar em "Conectar" dentro da janela.
4. Olhar a tela por 1 segundo, depois por 3 segundos.

## Evidência
- Foto logo após o clique, com a mensagem: `.claude/personas-qa/estado/personas/kenji/fotos/0068789-if1.png`
- Foto 0,7 s depois, só o círculo de carregando na tela inteira, sem menu: `.claude/personas-qa/estado/personas/kenji/fotos/0076322-if2.png`
- Foto 2 s depois, já em "Números de WhatsApp" e sem janela: `.claude/personas-qa/estado/personas/kenji/fotos/0091362-if3.png`
- Log da api: `CANAIS_MASTER_KEY ausente ou inválida`, `acao: configuracao` (o laboratório não tem a chave de cifra de canais).
- Credencial de 8 caracteres: o aviso "Credencial inválida: use ao menos 16 caracteres, sem espaços." fica na janela e não recarrega.

## Por que isso pesa para mim
Eu preciso do iFood conectado. Se a tela recarrega e apaga a explicação, eu não sei se errei, se foi conectado ou se falta algo do lado de vocês. Eu tentaria de novo, e de novo.

## Sugestão
Depois do erro de "canal não liberado", a janela deve ficar aberta com o aviso, sem recarregar a tela e sem apagar os campos. O texto fica certo.

## Hipótese técnica
O aviso certo vem de `frontend/src/shared/api_client/mensagens.ts:13` (`configuracao_ausente`), e a janela é `frontend/src/modules/canais/components/ConectarCanalDialog.tsx`. Não achei o que recarrega o app depois do erro; vale ver se a resposta de erro dispara a renovação de sessão ou um `refetch` que remonta a rota (a splash de tela cheia é a de `frontend/src/app/guards.tsx`). O mesmo recarregamento aconteceu uma vez ao salvar a chave Pix de Pagamentos (a tela voltou para "Cobranças" e a chave não ficou salva na primeira vez), então pode não ser só do iFood. Não reproduzi o do Pix de novo.
