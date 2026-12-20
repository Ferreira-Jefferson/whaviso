---
id: joana-r11-004
severidade: P2
persona: joana
fase: 2 (clientes_fiado)
rota: /clientes
lente: Persona
status: novo
---

## O que eu queria fazer
Em Clientes, ver o que cada cliente já comprou e se algum deve fiado.

## O que aconteceu
No alto de Clientes há o seletor "Lista | CRM". Ao tocar em CRM, abre a tela com duas abas ("Clientes", "O que compram") e dois avisos "Sem permissão. Seu cargo não dá acesso a esta área". É um atalho para uma área que a atendente não pode ver.

## Passos
1. Celular, Joana: Clientes, tocar em "CRM".

## Evidência
`ver`: heading "CRM", tabpanel com `alert` "Sem permissão" duas vezes. Foto: .claude/personas-qa/estado/personas/joana-t13/fotos (nome crm).

## Por que isso pesa para mim
Toco num botão do menu e caio num erro. A ficha diz que atalho para área negada é problema.

## Sugestão
Esconder o seletor CRM de quem não tem a permissão.

## Hipótese técnica
O seletor de seção de Clientes não confere a permissão de CRM.
