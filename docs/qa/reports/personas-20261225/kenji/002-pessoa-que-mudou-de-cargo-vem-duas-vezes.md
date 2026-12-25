---
id: kenji-002
severidade: P2
persona: kenji
fase: reaproveitar cadastro entre lojas
rota: /pessoas
lente: Persona
status: novo
---

# Funcionária que deixou de ser motoboy chega duas vezes na outra loja

1. **O que eu queria fazer:** trazer a Aiko, sushiman do Sushi Bar, para a Kenji Centro.
2. **O que aconteceu:** ela foi cadastrada como Motoboy por engano e corrigida para Sushiman na tela. No Sushi Bar aparece uma vez em Pessoas, mas segue como motoboy livre em Entregas. Na Kenji Centro chegaram duas Aikos.
3. **Passos:**
   1. No Sushi Bar, cadastrar uma pessoa com o cargo Motoboy.
   2. Editar a pessoa, trocar o cargo para Sushiman e salvar.
   3. Na Kenji Centro, trazer tudo do Sushi Bar e abrir Pessoas.
4. **Evidência:** resultado "3 motoboys trazidos" e "1 funcionário trazido". Em Pessoas: "Aiko Sushiman Motoboy" e "Aiko Sushiman Sushiman", com o mesmo final de telefone. No Sushi Bar, `/despacho` oferece a Aiko na escolha de motoboy. Fotos (pasta temporária do laboratório, `lab-estado/personas/kenji/fotos/`): `3377293-pessoas-aiko-dupla.png`.
5. **Por que isso pesa para mim:** posso mandar uma entrega para quem fica na cozinha, e a equipe da loja nova já nasce errada. Arquivei a Sushiman e a Motoboy continuou ativa.
6. **Sugestão:** ao trocar o cargo de Motoboy para outro, tirar a pessoa da lista de motoboys ou perguntar. Ao trazer, não criar a mesma pessoa duas vezes.
7. **Hipótese técnica:** a troca de cargo não desativa a linha em `motoboys`; `ativosDaLoja` (`backend/apps/api/src/modules/motoboys_conta/repo.ts:51`) filtra só por `ativo`. A causa parece anterior à função nova, que a espalha para outra loja.
