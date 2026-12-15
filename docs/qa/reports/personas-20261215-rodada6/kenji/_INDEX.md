# Índice, Kenji, rodada 6

| id | sev | fase | rota | título |
| --- | --- | --- | --- | --- |
| kenji-r6-001 | P2 | Cardápio e pedidos | /cardapio | Grupo obrigatório sem opção bloqueia o item; Salão culpa "dia ou horário" |
| kenji-r6-002 | P2 | Configurar as lojas | /pagamentos | Pix é por loja e a tela não diz; título sem o nome da loja |

## P3
- O código do pedido repete entre lojas (261215-001 no sushi e na Vó).
- Mesas ordenadas como texto: "Mesa 10" vem antes de "Mesa 2".
- Cardápio, Pagamentos, Relatórios, Dashboard e Motoboys não trazem o nome da loja no título (o banner traz).
- "Conectar com a Meta" no laboratório não mostra nada ao dono (sem erro e sem espera).
- Horários: depois de corrigir um período sobreposto, o aviso "Esse horário se sobrepõe" ficou na tela da segunda-feira mesmo com "Salvo".
- Não existe uma saída única com pedidos das duas lojas para o Bruno: são duas corridas, uma por loja (o acerto soma certo em Motoboys).
- Mapa da zona por raio sem centro legível: não vejo em texto onde é o centro do raio.
- Rota /primeiros-passos dá 404 (o link do menu leva à tela certa).
- Laboratório: o botão "Continuar com Google" não clica por texto (a camada real do GIS fica por cima, aria-hidden); usei `css=div.z-10.absolute`.
- Laboratório: `selecionar "Loja"`/`"Item do cardápio"` cai no botão (?) com o mesmo rótulo; precisa de `role=combobox[...]`.
