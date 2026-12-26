import type { ConteudoTela } from '../tipos'

const SEM_PEDIDO = 'Nenhum pedido permite esta ação agora. Espere um pedido chegar.'

export const PEDIDOS: ConteudoTela = {
  tela: 'pedidos',
  nome: 'Pedidos',
  resumo: 'Mostra os pedidos do dia. Cada coluna é uma etapa do pedido.',
  partes: [
    { id: 'pedidos.novo', titulo: 'Novo pedido', oQueE: 'Registra um pedido à mão.', quandoUsar: 'Use quando o cliente pede no balcão ou por telefone.' },
    { id: 'pedidos.resumo', titulo: 'Resumo do dia', oQueE: 'Conta os pedidos do dia, os abertos, os problemas e os cancelados.', quandoUsar: 'Olhe aqui para saber se há problema para resolver.' },
    { id: 'pedidos.visao', titulo: 'Visão dos pedidos', oQueE: 'Troca entre o quadro do dia e as encomendas da semana.', quandoUsar: 'Use Encomendas da semana para ver pedidos de outros dias.' },
    { id: 'pedidos.filtros', titulo: 'Filtros', oQueE: 'Mostra só os pedidos do tipo ou da origem que você escolhe.', quandoUsar: 'Use quando há muitos pedidos no quadro.' },
    { id: 'pedidos.etapas', titulo: 'Etapas', oQueE: 'Troca a etapa que aparece na tela. O número conta os pedidos da etapa.', quandoUsar: 'Toque em uma etapa para ver os pedidos dela.' },
    { id: 'pedidos.coluna', titulo: 'Coluna da etapa', oQueE: 'Reúne os pedidos que estão na mesma etapa.', quandoUsar: 'Siga as colunas, de Novo até Entregue ou retirado.' },
    { id: 'pedidos.cartao', titulo: 'Cartão do pedido', oQueE: 'Mostra o cliente, os itens, o pagamento e o total.', quandoUsar: 'Toque no cartão para ver todos os detalhes.' },
    { id: 'pedidos.mover', titulo: 'Mover', oQueE: 'Muda a etapa do pedido.', quandoUsar: 'Use quando o pedido avança. Use também para corrigir a etapa.' },
    { id: 'pedidos.problema', titulo: 'Marcar problema', oQueE: 'Leva o pedido para a coluna Problema, com o motivo.', quandoUsar: 'Use quando algo impede o pedido de seguir.' },
    { id: 'pedidos.cancelar', titulo: 'Cancelar pedido', oQueE: 'Cancela o pedido e guarda o motivo.', quandoUsar: 'Use quando o cliente desiste ou a loja não pode atender.' },
  ],
  tarefas: [
    {
      id: 'pedido-novo', tela: 'pedidos', titulo: 'Lançar um pedido à mão', permissao: 'pedidos:gerir',
      palavras: 'novo criar fazer registrar anotar cadastrar balcão telefone manual venda',
      passos: [
        { alvo: 'pedidos.novo', texto: 'Toque em Novo pedido.', avancaSozinho: true },
        { alvo: 'pedidos.novo-cliente', texto: 'Busque o cliente. Toque no nome dele. Se o cliente é novo, preencha o nome e o telefone. Depois, toque em Cadastrar e continuar.', avancaSozinho: true },
        { alvo: 'pedidos.novo-modalidade', texto: 'Escolha Entrega ou Retirada. Se for entrega, confira o endereço e a taxa.' },
        { alvo: 'pedidos.novo-itens', texto: 'Escreva o nome do item. Toque no tamanho. Marque as escolhas e toque em Concluir. Para mais itens, escreva outro nome.' },
        { alvo: 'pedidos.novo-pagamento', texto: 'Escolha a forma de pagamento.' },
        { alvo: 'pedidos.novo-lancar', texto: 'Confira o total. Toque em Lançar pedido.' },
      ],
    },
    {
      id: 'pedido-mover', tela: 'pedidos', titulo: 'Mudar a etapa de um pedido', permissao: 'pedidos:gerir',
      palavras: 'mover avançar voltar status preparo pronto saiu entregue concluir retirou coluna',
      passos: [
        { alvo: 'pedidos.mover', texto: 'Ache o pedido. Toque em Mover.', avancaSozinho: true, seFaltar: SEM_PEDIDO },
        { alvo: 'pedidos.destinos', texto: 'Toque na nova etapa.' },
      ],
    },
    {
      id: 'pedido-problema', tela: 'pedidos', titulo: 'Marcar um pedido com problema', permissao: 'pedidos:gerir',
      palavras: 'erro errado reclamação endereço atraso problema',
      passos: [
        { alvo: 'pedidos.problema', texto: 'Ache o pedido. Toque no botão com o sinal de exclamação.', avancaSozinho: true, seFaltar: SEM_PEDIDO },
        { alvo: 'pedidos.motivo', texto: 'Escreva o que aconteceu.' },
        { alvo: 'pedidos.motivo-confirmar', texto: 'Toque em Marcar como problema.' },
      ],
    },
    {
      id: 'pedido-cancelar', tela: 'pedidos', titulo: 'Cancelar um pedido', permissao: 'pedidos:gerir',
      palavras: 'cancelamento desistiu desistir apagar excluir remover',
      passos: [
        { alvo: 'pedidos.cancelar', texto: 'Ache o pedido. Toque no botão com o círculo cortado.', avancaSozinho: true, seFaltar: SEM_PEDIDO },
        { alvo: 'pedidos.motivo', texto: 'Escreva o motivo do cancelamento.' },
        { alvo: 'pedidos.motivo-confirmar', texto: 'Confira o número do pedido no título. Toque em Cancelar pedido.' },
      ],
    },
  ],
}
