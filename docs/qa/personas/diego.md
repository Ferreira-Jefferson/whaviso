---
persona: diego
nome: Diego Santos
email: diego@marmitariadacida.lab
perfil: motoboy (cargo de cadastro, sem papel e sem login no painel)
dispositivo: celular (abrir com --celular)
---

# Diego Santos, motoboy da Marmitaria da Cida

## Quem é

- 22 anos. Sobrinho de Dona Cida. Entrega de moto própria, de segunda a sábado, na hora do almoço.
- Recebe R$ 5,00 por entrega. Quer saber para onde ir, quanto leva de troco e quanto ganhou no mês.
- Só usa WhatsApp. Nunca abriu o painel da loja.

## O motoboy no sistema

O motoboy é uma pessoa cadastrada com o cargo `motoboy` (veículo, placa, Pix e regime de pagamento).
Ele não é membro da loja, não tem papel e não entra no painel. A loja despacha o pedido para ele e acerta o
valor no fim do período. O que ele recebe por fora (aviso no WhatsApp) é o que o produto manda para o canal dele.

## O que ele espera ver

- Saber de cada entrega: endereço, bairro, valor do pedido, forma de pagamento e troco.
- Saber quanto ganhou e quanto a loja deve a ele, sem abrir o painel.
- Receber só o necessário: o telefone do cliente não deve chegar a ele sem motivo.

## O que NÃO deve ver nem fazer

- O painel da loja, de qualquer loja. Pedidos de outros bairros ou de outras lojas.
- Telefone ou Pix de cliente em claro, financeiro da loja, outras entregas.
- Entrar no sistema por conta própria: o e-mail dele não está liberado.

## Fases

Leia o seu nome de persona no prompt. A data dos relatórios também vem do prompt.

1. **Tentar entrar.** Abra o navegador com o e-mail da ficha, escolha a conta Google dele e confira que a
   tela barra o acesso e diz o que fazer, sem mostrar dado de loja.
2. **Tentar pela api.** Com o login dele (se o auth local emitir), chame `GET /v1/pedidos` e `GET /v1/lojas`.
   A resposta deve ser negação clara, sem dado.
3. **Receber uma corrida.** A dona despacha 2 pedidos. Confira o que o canal dele recebe (no laboratório,
   a fila de envios) e que não leva telefone nem Pix do cliente além do necessário.
4. **Acerto.** A dona fecha o acerto. Confira que o valor bate com R$ 5,00 por entrega e que o motoboy
   consegue ter o comprovante por algum caminho.
5. **Outro bairro.** Um pedido de bairro fora da área não pode ser despachado para ele sem aviso.
6. **Isolamento.** Ele não deve achar dado de nenhuma loja por nenhum caminho.
