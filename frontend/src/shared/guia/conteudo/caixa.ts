import type { ConteudoTela } from '../tipos'

const CAIXA_FECHADO = 'O caixa está fechado. Abra o caixa primeiro.'

export const CAIXA: ConteudoTela = {
  tela: 'caixa',
  nome: 'Caixa',
  resumo: 'Controla o dinheiro do turno, da abertura ao fechamento.',
  partes: [
    { id: 'caixa.abrir', titulo: 'Abrir caixa', oQueE: 'Inicia o caixa do turno.', quandoUsar: 'Use antes da primeira venda do turno.' },
    { id: 'caixa.venda', titulo: 'Registrar venda', oQueE: 'Registra uma venda que não veio de um pedido.', quandoUsar: 'Use quando o cliente compra e paga no balcão.' },
    { id: 'caixa.suprimento', titulo: 'Suprimento', oQueE: 'Registra dinheiro que entra na gaveta sem venda.', quandoUsar: 'Use quando você coloca troco na gaveta.' },
    { id: 'caixa.sangria', titulo: 'Sangria', oQueE: 'Registra dinheiro que sai da gaveta.', quandoUsar: 'Use quando você retira dinheiro durante o turno.' },
    { id: 'caixa.fechar', titulo: 'Fechar caixa', oQueE: 'Encerra o caixa do turno e compara os valores.', quandoUsar: 'Conte o dinheiro da gaveta antes de fechar.' },
    { id: 'caixa.esperado', titulo: 'Esperado em dinheiro', oQueE: 'Mostra o dinheiro que deve estar na gaveta.', quandoUsar: 'Compare este valor com o dinheiro contado.' },
    { id: 'caixa.recebido', titulo: 'Total recebido', oQueE: 'Soma tudo o que entrou, em todas as formas de pagamento.', quandoUsar: 'Olhe aqui para saber quanto a loja recebeu no turno.' },
    { id: 'caixa.origem', titulo: 'De onde veio', oQueE: 'Separa o recebido em balcão, salão, entrega e fiado.', quandoUsar: 'Use para saber qual venda trouxe mais dinheiro.' },
    { id: 'caixa.fiado', titulo: 'Fiado: quem deve', oQueE: 'Mostra os clientes que vão pagar depois.', quandoUsar: 'Toque em Dar baixa quando o cliente pagar.' },
  ],
  tarefas: [
    {
      id: 'caixa-abrir', tela: 'caixa', titulo: 'Abrir o caixa', permissao: 'caixa:gerir',
      palavras: 'começar iniciar abertura turno troco gaveta',
      passos: [
        { alvo: 'caixa.abrir', texto: 'Toque em Abrir caixa.', avancaSozinho: true, seFaltar: 'O caixa já está aberto. Você pode registrar as vendas.' },
        { alvo: 'caixa.saldo-inicial', texto: 'Digite o dinheiro que já está na gaveta. Sem troco, deixe zero.' },
        { alvo: 'caixa.abrir-confirmar', texto: 'Confira o valor. Toque em Abrir caixa.' },
      ],
    },
    {
      id: 'caixa-venda', tela: 'caixa', titulo: 'Registrar uma venda no caixa', permissao: 'caixa:gerir',
      palavras: 'vender venda balcão lançar dinheiro cartão pix receber',
      passos: [
        { alvo: 'caixa.venda', texto: 'Toque em Registrar venda.', avancaSozinho: true, seFaltar: CAIXA_FECHADO },
        { alvo: 'caixa.valor', texto: 'Digite o valor da venda.' },
        { alvo: 'caixa.forma', texto: 'Escolha a forma de pagamento.' },
        { alvo: 'caixa.movimento-confirmar', texto: 'Confira o valor. Toque em Registrar venda.' },
      ],
    },
    {
      id: 'caixa-sangria', tela: 'caixa', titulo: 'Retirar dinheiro do caixa (sangria)', permissao: 'caixa:gerir',
      palavras: 'tirar saída gaveta sangria retirada',
      passos: [
        { alvo: 'caixa.sangria', texto: 'Toque em Sangria.', avancaSozinho: true, seFaltar: CAIXA_FECHADO },
        { alvo: 'caixa.valor', texto: 'Digite o valor retirado.' },
        { alvo: 'caixa.movimento-confirmar', texto: 'Confira o valor. Toque em Registrar sangria.' },
      ],
    },
    {
      id: 'caixa-suprimento', tela: 'caixa', titulo: 'Colocar dinheiro no caixa (suprimento)', permissao: 'caixa:gerir',
      palavras: 'adicionar troco entrada reforço gaveta suprimento',
      passos: [
        { alvo: 'caixa.suprimento', texto: 'Toque em Suprimento.', avancaSozinho: true, seFaltar: CAIXA_FECHADO },
        { alvo: 'caixa.valor', texto: 'Digite o valor que entra na gaveta.' },
        { alvo: 'caixa.movimento-confirmar', texto: 'Confira o valor. Toque em Registrar suprimento.' },
      ],
    },
    {
      id: 'caixa-fechar', tela: 'caixa', titulo: 'Fechar o caixa', permissao: 'caixa:gerir',
      palavras: 'encerrar terminar fechamento conferir contar turno diferença gaveta',
      passos: [
        { alvo: 'caixa.fechar', texto: 'Conte o dinheiro da gaveta. Toque em Fechar caixa.', avancaSozinho: true, seFaltar: 'O caixa já está fechado.' },
        { alvo: 'caixa.contado', texto: 'Digite o valor que você contou.' },
        { alvo: 'caixa.fechar-confirmar', texto: 'Confira a diferença. Toque em Fechar caixa.' },
      ],
    },
  ],
}
