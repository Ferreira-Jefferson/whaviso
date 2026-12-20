---
id: marcos-r10-002
severidade: P2
persona: marcos
fase: 1 (equipe)
rota: /fiscal (aba Emissor)
lente: Persona
status: novo
---

# Notas fiscais, aba Emissor: manda cadastrar "ao lado", mas o gerente não vê formulário nem aviso

## O que eu queria fazer
Emitir nota fiscal de um pedido. A tela Documentos diz para cadastrar o emissor na aba Emissor.

## O que aconteceu
Em Documentos, "Antes de emitir uma nota" tem o botão "Ir para o Emissor". Na aba Emissor, o texto diz "Nenhum emissor configurado. Cadastre os dados ao lado", mas não há campo nenhum ao lado, nem frase dizendo que só o dono cadastra. Nas telas de Pix e do Atendente o gerente lê "Só o dono troca...". Aqui, nada.

## Passos
1. Entrar como gerente.
2. Menu Financeiro, Notas fiscais.
3. Clicar em Emissor (ou em "Ir para o Emissor").

## Evidência
Foto: .claude/personas-qa/estado/personas/marcos-t10/fotos/6692525-emissor.png (um cartão só, sem formulário).

## Por que isso pesa para mim
Fico procurando um formulário que não existe e não sei que devo pedir à Patrícia. A ficha diz que credencial fiscal não é minha.

## Sugestão
Para o gerente, trocar a frase por "Só o dono cadastra o emissor. Peça ao dono." e esconder ou trocar o botão "Ir para o Emissor" em Documentos.

## Hipótese técnica
Texto fixo em frontend/src/modules/fiscal/components/FiscalConfig.tsx:149, igual para qualquer cargo, com o formulário escondido por papel.
