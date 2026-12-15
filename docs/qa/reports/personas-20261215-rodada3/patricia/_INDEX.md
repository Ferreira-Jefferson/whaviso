# Índice, Patrícia, rodada 3 (20261215)

| id | severidade | fase | rota | título |
| --- | --- | --- | --- | --- |
| patricia-r3-001 | P1 | Cardápio, opções e motoboys | /motoboys | Cadastrar motoboy abrindo a tela direto dá "Escolha a loja" sem campo de loja |
| patricia-r3-002 | P2 | Gestão | /campanhas | Campanha sem mensagem e sem caminho para conseguir uma |
| patricia-r3-003 | P2 | Entregas | /despacho | Entrega por aplicativo exige motoboy cadastrado para "Saiu para entrega" |
| patricia-r3-004 | P2 | Gestão | /clientes | Textos sem acento persistem ("Enderecos", "Mes", "nao" nas mensagens da api) |

## P3 (só aqui)

- Campo de dinheiro com valor pronto: digitar sobre "R$ 15,00" sem selecionar tudo vira "R$ 1.514,00" e salva sem aviso (Fidelidade, "Valor do brinde"). Com selecionar tudo e digitar funciona.
- 403 em `/v1/acessos/minhas` ("Sem acesso a nenhuma loja") ao abrir Lojas logo depois do primeiro acesso.
- `ERR_ABORTED` em `/realtime/stream` a cada troca de página.
- Estoque, Insumos: "Mínimo: 2 kgCusto: R$ 5,00 / kg" sem separador na leitura por tecnologia assistiva.
- Relatórios de vendas não mostram custo nem lucro por item ou por tamanho (só a ficha em Estoque mostra).
- Mover pedido: o texto diz "Dá para voltar uma etapa também" mas só aparece o botão de avançar nas etapas iniciais.
- Grupo de opções não tem botão de apagar (só editar), sobrou o grupo "Teste".
