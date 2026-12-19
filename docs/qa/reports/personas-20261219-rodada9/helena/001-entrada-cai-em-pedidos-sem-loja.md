---
id: helena-r9-001
severidade: P2
persona: helena
fase: 1
rota: /pedidos
lente: Persona
status: novo
---

# Depois do login, a admin cai em "Nenhuma loja definida" com "Criar loja"

## O que eu queria fazer
Entrar e ir direto ao console. Eu sou da equipe, não tenho restaurante.

## O que aconteceu
Após "Continuar como Helena Duarte", a tela abre em `/pedidos` com o aviso "Nenhuma loja definida" e o botão "Criar loja". O menu lateral só tem "Configuração", "Console" e "Sair". O caminho do console é um link pequeno no rodapé.

## Passos
1. `/entrar` > "Continuar com Google" > "Continuar como Helena Duarte (helena@whaviso.lab)".
2. `ver`: URL `/pedidos`, heading "Nenhuma loja definida", botão "Criar loja".

## Evidência
Foto: `.claude/personas-qa/estado/personas/helena/fotos/6617008-h-painel.png`.

## Por que isso pesa para mim
Parece que a minha conta está quebrada ou incompleta. "Criar loja" convida a criar um restaurante que não existe. Quem é só do console perde o primeiro minuto.

## Sugestão
Quem só tem papel de console entra direto em `/plataforma/painel`.

## Hipótese técnica
O redirecionamento pós-login não considera o papel de plataforma quando não há loja ativa.
