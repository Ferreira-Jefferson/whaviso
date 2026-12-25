---
id: kenji-005
severidade: P2
persona: kenji
fase: reaproveitar cadastro entre lojas
rota: /lojas
lente: Persona
status: novo
---

# Janelas de edição e avisos não dizem de qual loja estão falando

1. **O que eu queria fazer:** ter certeza de que cada mudança valia só para a Kenji Centro.
2. **O que aconteceu:** desligar item, desativar zona e arquivar pessoa avisam antes: "Vale só para a loja Kenji Centro. Nas outras lojas nada muda." Outros pontos não dizem nada:
   - "Editar loja" não tem o nome da loja no título. Dá para abrir a Kenji Centro com a Vó Lurdes no topo, e na aba Entrega nada diz de quem são as zonas.
   - Nessa situação, a janela de trazer diz "Para a loja aberta: Kenji Centro", mas a loja aberta é a Vó Lurdes. O destino é o certo, o rótulo não.
   - "Editar item" (preço) não cita a loja, nem antes nem depois.
   - Os avisos finais são só "Zona desativada." e "Pessoa arquivada.". O do motoboy é o modelo bom: "Bruno desativado só em Kenji Centro. Desfazer".
3. **Passos:** com a Vó Lurdes aberta, ir em Lojas e tocar em Editar na Kenji Centro. Depois, mudar um preço, desativar uma zona e arquivar uma pessoa.
4. **Evidência:** Fotos (pasta temporária do laboratório, `lab-estado/personas/kenji/fotos/`): `3614007-editar-outra-loja.png`, `3449694-preco-antes.png`, `3521833-zona-depois.png`, `3505434-pessoa-depois.png`, `3418333-bruno-antes.png`.
5. **Por que isso pesa para mim:** deixo duas abas abertas o dia todo. Mudar a taxa da loja errada é questão de tempo.
6. **Sugestão:** título "Editar loja: Kenji Centro", rótulo "Para a loja" e avisos finais com o nome da loja.
7. **Hipótese técnica:** `frontend/src/modules/lojas/components/FormularioLoja.tsx:250`, `frontend/src/shared/trazer_de_loja/TrazerDeLoja.tsx:99`, `frontend/src/modules/lojas/entrega/ZonaDialog.tsx:159`, `frontend/src/modules/pessoas/components/PessoaDialog.tsx:231`.
