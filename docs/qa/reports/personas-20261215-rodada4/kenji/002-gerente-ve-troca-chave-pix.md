---
id: kenji-r4-002
severidade: P2
persona: kenji
fase: Gerente
rota: /pagamentos
lente: Seguranca
status: novo
---

## O que eu queria fazer
Dar à Larissa (gerente) só o dia a dia da loja. O dinheiro que cai na minha chave Pix é meu.

## O que aconteceu
A gerente abre Pagamentos > Chave Pix. Ela vê o tipo da chave mascarado, o titular, a cidade e a data, e o formulário "Trocar a chave" (Tipo, Chave Pix). Não enviei a troca (seria mexer no dinheiro do dono), então não sei se a api recusa.

## Passos
1. Entrar como Larissa (`kenji-gerente`).
2. Abrir Pagamentos e marcar "Chave Pix".

## Evidência
Foto: `.claude/personas-qa/estado/personas-rodada4/kenji-gerente/fotos/5990239-gerente-pix.png`. Trecho do `ver`: "heading Trocar a chave", "combobox Tipo da chave Pix".

## Por que isso pesa para mim
Se a gerente troca a chave, o Pix dos clientes vai para a conta dela. A tela devia nem oferecer isso.

## Sugestão
Esconder "Trocar a chave" (ou a aba inteira) para o papel gerente, ou deixar o botão travado com "Só o dono troca a chave".

## Hipótese técnica
O menu por papel esconde Lojas e Equipe, mas a rota de Pagamentos não filtra o formulário por papel. Falta conferir a permissão na api.
