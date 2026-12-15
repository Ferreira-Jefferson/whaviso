---
id: kenji-r5-002
severidade: P2
persona: kenji
fase: Relatórios, equipe e isolamento
rota: /llm
lente: Seguranca
status: novo
---

## O que eu queria fazer
Dar à Larissa o dia a dia do sushi sem deixar ela mexer nas chaves da conta. O convite diz que a gerente "não pode ver ou trocar as chaves da IA e do WhatsApp".

## O que aconteceu
A Larissa abre Atendente e vê o formulário completo "Cadastrar a senha de acesso" (serviço, modelo, campo da chave e os botões "Testar senha" e "Salvar senha"). Ao preencher e salvar, a api recusa (403) e a tela mostra "Só o dono da loja pode cadastrar ou trocar a chave.". A api protege, mas a tela convida a tentar. No Pix e em Canais a tela já esconde o formulário e avisa "Só o dono troca a chave" / "Só o dono da conta conecta".

## Passos
1. Entrar como Larissa (`kenji-gerente`, gerente só do sushi).
2. Configuração > Atendente, aba "Chave".
3. Preencher o campo da senha com qualquer texto e clicar "Salvar senha".

## Evidência
Foto: `.claude/personas-qa/estado/personas-rodada5/kenji-gerente/fotos/1890942-gerente-atendente-form.png`. Erro: `HTTP 403 PUT /v1/llm/credencial {"error":{"code":"proibido",...}}`. Mensagem na tela: "Só o dono da loja pode cadastrar ou trocar a chave.".

## Por que isso pesa para mim
A chave da IA gera gasto na minha conta. A api barra, mas a gerente vê um botão que não pode usar e eu fico sem saber se ela consegue ver a chave guardada. A tela de Pagamentos e a de Canais já tratam isso melhor.

## Sugestão
Fazer como no Pix: para a gerente, trocar o formulário por "Só o dono troca a chave" e mostrar só o estado (ativa ou não).

## Hipótese técnica
A rota do Atendente (`/llm`) não filtra o formulário por papel, como Pagamentos e Canais passaram a fazer.
