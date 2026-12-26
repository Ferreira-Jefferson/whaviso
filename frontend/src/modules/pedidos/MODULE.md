# pedidos (frontend)

## Propósito
Kanban operacional de pedidos da loja ativa: colunas novo, em preparo, pronto, saiu para entrega, entregue e problema.
Cards com código, cliente, total, tempo, modalidade e ações de transição. Rota `/pedidos`.

## Entry points
- `index.ts`: export default da página (para `lazy(() => import('@/modules/pedidos'))` no registry de rotas).

## Dados
- `GET /v1/pedidos` (kanban, filtros modalidade/origem/data) e `POST /v1/pedidos/:id/status`.
- Contratos: `@/shared/contracts/_generated/pedidos` (não redefinir).
- Cache: raiz `['pedidos']`. O realtime (`pedido.atualizado`) invalida essa raiz via `MAPA_INVALIDACAO`;
  a página também assina o evento só para destacar o card que mudou.

## Notas
- Mover e arrastar levam a qualquer etapa. A janela Mover mostra todas, marca a atual e diz o que falta
  quando a etapa não pode ser usada (`etapasMover`). O cartão anda na hora e volta se a api recusa (`comCartaoMovido`).
- Os destinos de cada card vêm do servidor (`destinos`); o cliente nunca decide a transição.
- Motivo é obrigatório para `problema` (dialog próprio).
- Mock aprovado: `docs/pivot/mocks/pedidos/index.html`.

## Itens do Novo pedido

- `components/ItensDoPedido.tsx` tem a busca de um lado e o pedido do outro; `components/ItemDoPedido.tsx` é o cartão com as escolhas.
- `busca_itens.ts` procura também dentro das opções (o nome do prato pode ser uma opção) e entende quantidade e tamanho no texto.
- `itens_pedido.ts` guarda as regras puras: o que vale, o que falta, o resumo e o que repete da unidade anterior.
- Passar do máximo do grupo só avisa em amarelo. Falta de escolha obrigatória impede lançar.
