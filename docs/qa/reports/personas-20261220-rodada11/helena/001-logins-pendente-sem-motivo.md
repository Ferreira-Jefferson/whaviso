---
id: helena-r11-001
severidade: P2
persona: helena
fase: 1
rota: /plataforma/acessos-login
lente: Persona
status: novo
---

# Login pendente de quem tentou entrar aparece como "Manual" e sem a observação

## O que eu queria fazer
Abrir Logins e entender por que um e-mail está pendente: alguém que eu adicionei, ou alguém que tentou entrar sem acesso.

## O que aconteceu
Um e-mail sem acesso tentou entrar e recebeu "Acesso não permitido". Na lista da Helena ele surgiu como Pendente, mas a coluna Origem mostra "Manual", igual a um e-mail que a própria operadora adicionou pelo campo "Adicionar e-mail". A observação "Tentou entrar sem acesso" não aparece em nenhum lugar da tela. No banco, a linha tem origem `admin` e observação "Tentou entrar sem acesso".

## Passos
1. Abrir um navegador com um e-mail sem acesso (intruso-r11@helena.lab), clicar em "Continuar com Google" e escolher a conta.
2. A tela de entrar mostra "Acesso não permitido. Se você deveria ter acesso, entre em contato com o suporte."
3. Como Helena, abrir /plataforma/acessos-login e filtrar por "Pendente".
4. Adicionar teste2-r11@helena.lab pelo campo "Adicionar e-mail" e comparar a linha com a do intruso.

## Evidência
- Linha do intruso: `intruso-r11@helena.lab Pendente Ainda não Manual Não Aprovar Revogar`.
- Linha do e-mail adicionado a mão: `teste2-r11@helena.lab Pendente Ainda não Manual Não Aprovar Revogar`. As duas são iguais.
- Foto: .claude/personas-qa/estado/personas/helena/fotos/1729854-logins_pendente.png

## Por que isso pesa para mim
Eu aprovo e-mail de dono com base em quem pediu acesso. Se uma tentativa se mistura com os meus cadastros, não sei se aprovo alguém que o suporte já combinou ou um desconhecido. Sem o motivo, eu teria de perguntar fora do sistema.

## Sugestão
Mostrar a observação na linha (ex.: texto pequeno "Tentou entrar sem acesso em 20/12 01:41") e trocar a Origem para algo como "Tentativa de entrada". Opcional: filtro "Tentativas".

## Hipótese técnica
A origem da tentativa é gravada como `admin` e a tela traduz para "Manual". A coluna `observacao` de `acessos_permitidos` não entra na lista da tela de Logins.
