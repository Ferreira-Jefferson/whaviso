---
id: patricia-r2-005
severidade: P2
persona: patricia
fase: 7. Financeiro e fiscal
rota: /fiscal
lente: Persona
status: novo
---

## O que eu queria fazer
Emitir nota para uma empresa que encomendou kit festa, com o CNPJ dela na nota.

## O que aconteceu
- No detalhe do pedido da empresa (261214-002, obs. "nota para CNPJ") e no cadastro do cliente "Escritório Alfa" não há campo de CPF/CNPJ nem botão de nota. O CPF/CNPJ do comprador que a equipe disse ter incluído não aparece na tela.
- Em Fiscal, aba "Emissor", preenchi credencial e CNPJ e cliquei "Salvar configuração": erro cru "Erro interno" (HTTP 500). Pode ser limite do laboratório, mas a tela não explica nada.
- A aba "Itens" fala em CSOSN, CST, NCM e CFOP.
- "Documentos" ficou vazio, então não vi onde se pede a nota.

## Passos
1. Pedidos, abrir o pedido 261214-002, procurar "nota".
2. Clientes, abrir "Escritório Alfa".
3. Fiscal, "Emissor", preencher, "Salvar configuração".

## Evidência
- `HTTP 500 PUT /v1/fiscal/config {"error":{"code":"erro_interno","message":"Erro interno"}}`
- `ver` do detalhe do pedido: seções Cliente, Itens, Observação, Pagamento; nada de nota.
- `ver` de Itens: `Configure o emissor ... CSOSN (Simples/MEI) ou CST`.

## Por que isso pesa para mim
Preciso emitir nota para empresa. Sigo precisando de outro sistema, e o erro 500 me deixa sem saber se o problema é meu.

## Sugestão
Campo CPF/CNPJ no pedido e no cliente, com botão "Emitir nota" no detalhe do pedido. Trocar o erro 500 por mensagem clara. Explicar NCM/CFOP em palavras simples ou preencher por padrão para doces.

## Hipótese técnica
500 no `PUT /v1/fiscal/config` provavelmente por falta de chave de cifra da credencial no laboratório; a api devolve `erro_interno` em vez de mensagem de configuração.
