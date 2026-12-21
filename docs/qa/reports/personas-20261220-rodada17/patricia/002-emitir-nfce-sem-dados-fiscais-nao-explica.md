---
id: patricia-r17-002
severidade: P2
persona: patricia
fase: Fase 3 (fiscal)
rota: /fiscal
lente: Persona
status: novo
---

# Emitir NFC-e de pedido com item sem dado fiscal: o botão não responde na tela

1. **O que eu queria fazer.** Emitir a nota do pedido da Bia para o CNPJ de uma empresa.

2. **O que aconteceu.** Salvei o emissor (ficou "Emissão ativa"), digitei o CNPJ no pedido FDC-261220-007 e cliquei em "Emitir NFC-e". A api respondeu 422 `itens_sem_dado_fiscal` com texto claro ("Cadastre os dados fiscais (NCM, CFOP, origem, unidade e situação tributária) destes itens antes de emitir: Cappuccino, Brownie"). Na tela não vi mensagem nenhuma, nem logo depois do clique nem na foto ou na árvore: o botão parece não fazer nada. Repeti 3 vezes com o mesmo resultado.

3. **Passos.**
   1. Notas fiscais > Emissor: credencial e CNPJ, "Salvar".
   2. Documentos: digitar o CNPJ no pedido FDC-261220-007.
   3. "Emitir NFC-e".

4. **Evidência.** Fotos `.claude/personas-qa/estado/personas/patricia/fotos/3377576-fiscal-erro2.png` e `3410064-fiscal-erro3.png` (sem mensagem). Erro visto no `ver`: `HTTP 422 POST /v1/fiscal/documentos {"error":{"code":"itens_sem_dado_fiscal",...}}`.

5. **Por que pesa.** Sem o texto, não sei que faltam os dados fiscais de Cappuccino e Brownie na aba Itens. Acho que o sistema travou e volto a emitir a nota no papel.

6. **Sugestão.** Mostrar a mensagem da api junto ao pedido (ou um aviso fixo) com atalho para a aba Itens.

7. **Hipótese técnica.** Pode ser um toast curto que o laboratório não captura. Se for, a mensagem some antes de eu ler. Vale conferir se o erro 422 chega ao componente da lista "Pedidos a emitir".
