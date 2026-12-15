---
id: cida-012
severidade: P1
persona: cida
fase: Fechar o dia
rota: /caixa, /relatorios, /dashboard, /pagamentos
lente: Persona
status: novo
---

## O que eu queria fazer

No fim da terça eu queria saber: quanto vendi, quanto entrou em Pix, quanto em dinheiro, quanto devo ao Diego e quem ficou me devendo (fiado). E fechar o caixa conferindo a gaveta.

## O que aconteceu

- Total vendido: acho no "Dashboard" ("Faturamento realizado R$ 243,00", 6 pedidos entregues). Esse número funciona.
- Pix e dinheiro: não acho. Entreguei 6 pedidos (3 Pix, 3 dinheiro). Abri o Caixa antes do último e entreguei um pedido em dinheiro de R$ 24,00. O Caixa continuou com "Total de vendas R$ 0,00", "0 movimentos" e "Esperado em dinheiro R$ 100,00" (só a gaveta inicial). "Relatórios > Pagamentos" mostrou "Total recebido R$ 0,00". Pedido entregue não entra no Caixa. Para o Caixa bater, eu teria de digitar cada venda à mão em "Registrar venda", sem ligar ao pedido.
- Fechamento: fechei com R$ 124,00 contados. A tela voltou direto para "Nenhum caixa aberto". Não vi a diferença nem um resumo do dia.
- Diego: achei em Mais > Contas a pagar > aba "Acerto de motoboys": "4 entregas, R$ 20,00" com "Marcar como pago". Está certo (o pedido em problema não contou), mas o caminho é escondido.
- Fiado: não existe. "Forma de pagamento" do Caixa tem só Dinheiro, Crédito, Débito, Pix e Outro. A ficha do cliente não tem saldo devedor.

## Passos

1. Entregar 6 pedidos (3 Pix, 3 dinheiro). Abrir o Caixa com R$ 100,00 e entregar mais um em dinheiro (R$ 24,00).
2. Ver Caixa, Relatórios > Pagamentos, Dashboard.
3. Fechar o caixa com R$ 124,00.
4. Mais > Contas a pagar > Acerto de motoboys.
5. Procurar "fiado" em Caixa e Clientes.

## Evidência

- Caixa aberto: `Total de vendas R$ 0,00 0 movimentos ... Esperado em dinheiro R$ 100,00` (`.claude/personas-qa/estado/personas-rodada1/cida/fotos/7371766-caixa-aberto.png`).
- Relatórios > Pagamentos: `Total recebido R$ 0,00 Transações 0`.
- Dashboard: `Faturamento realizado R$ 243,00`.
- Acerto de motoboys: `Diego Por entrega R$ 20,00 Entregas 4` (`.../7651338-acerto.png`).
- `.../7702468-caixa-fechado.png`: após fechar, nenhuma diferença à vista.

## Por que isso pesa para mim

É a dor número 3 da minha lista ("não sei quanto entrou em Pix e quanto em dinheiro"). O sistema soma o total, mas não separa por forma de pagamento. Eu teria de digitar tudo de novo no Caixa. E o fiado dos meus 3 clientes antigos continua no caderno.

## Sugestão

Ao entregar um pedido, lançar a venda no Caixa aberto, na forma do pedido (Pix ou dinheiro). Mostrar "Pix R$ X / Dinheiro R$ Y" no Dashboard. Mostrar "Faltou R$ 0,00 / Sobrou R$ X" ao fechar. Criar "Fiado" como forma de pagamento, com o saldo na ficha do cliente.

## Hipótese técnica

Caixa e relatório de pagamentos leem só `movimentos` do caixa e cobranças Pix online. A entrega do pedido não gera movimento. Conferir `backend/apps/api/src/modules/caixa/service.ts` (existe `venda_pedido_valor.test.ts`, talvez o vínculo exista só por ação manual). O pedido com Pix na chave própria ("Minha chave Pix") também não gera cobrança nem confirmação.
