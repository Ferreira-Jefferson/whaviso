---
id: cida-r9-002
severidade: P2
persona: cida
fase: Deixar a loja pronta
rota: /lojas (aba Entrega)
lente: Persona
status: novo
---

1. **O que eu queria fazer**: cadastrar o segundo e o terceiro bairro (Limão R$ 6,00 e Casa Verde R$ 8,00).

2. **O que aconteceu**: preenchi o formulário "Nova zona" e toquei em "Criar zona" logo depois de digitar o valor do motoboy. A janela fechou, sem aviso, e a zona não foi criada. A lista continuou com 1 zona. Aconteceu 3 vezes seguidas. Quando apertei Tab (o campo do motoboy virou "R$ 5,00") e só depois toquei em "Criar zona", a zona entrou. A primeira zona da sessão também entrou no toque direto.

3. **Passos**
   1. Em Lojas, Editar, aba Entrega, "Nova zona" (já existe 1 zona).
   2. Preencher Nome da zona, Bairro, Taxa e Valor pago ao motoboy ("5,00").
   3. Tocar "Criar zona" sem sair do campo do motoboy.
   4. Conferir a lista e `GET /zonas`: a zona não existe.

4. **Evidência**: fotos `.claude/personas-qa/estado/personas/cida/fotos/*-depois-criar.png` (janela fechada, "Zonas ativas 1"). `ver` sem erro HTTP e sem aviso na tela. `sonda-api GET /zonas` devolveu só a primeira zona.

5. **Por que isso pesa para mim**: acho que cadastrei o bairro, mas ele não existe. O cliente do Limão ia aparecer como "fora da área" e eu perderia a venda sem saber por quê.

6. **Sugestão**: "Criar zona" deve salvar com o valor que está no campo, mesmo sem sair dele. Se não salvar, a janela deve ficar aberta e dizer o motivo.

7. **Hipótese técnica**: o formato do campo de moeda roda no blur e o clique chega em outro estado do formulário. Pode ser efeito do clique automatizado (mousedown, blur, reformatação, click). Um dedo real pode se comportar igual ou não: confirmar no celular. Arquivo provável: `frontend/src/modules/lojas/entrega/` (`ZonaDialog*`).
