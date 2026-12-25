import type { ConteudoTela } from '../tipos'

const SEM_ITEM = 'O cardápio não tem item nesta tela. Abra a aba Cardápio ou adicione um item.'

export const CARDAPIO: ConteudoTela = {
  tela: 'cardapio',
  nome: 'Cardápio',
  resumo: 'Guarda o que a loja vende: categorias, itens, preços e opções.',
  partes: [
    { id: 'cardapio.categoria-nova', titulo: 'Nova categoria', oQueE: 'Cria um grupo de itens, como Pizzas ou Bebidas.', quandoUsar: 'Crie a categoria antes de adicionar os itens dela.' },
    { id: 'cardapio.importar', titulo: 'Importar', oQueE: 'Lê um cardápio pronto e cria os itens para você conferir.', quandoUsar: 'Use quando você já tem o cardápio em arquivo ou foto.' },
    { id: 'cardapio.abas', titulo: 'Cardápio e Grupos de opções', oQueE: 'Troca entre os itens e os grupos de opções.', quandoUsar: 'Abra Grupos de opções para cuidar de tamanhos e adicionais.' },
    { id: 'cardapio.grupo-novo', titulo: 'Novo grupo', oQueE: 'Cria um grupo de opções, como Tamanho ou Borda.', quandoUsar: 'Use quando o cliente precisa escolher algo no item.' },
    { id: 'cardapio.categoria', titulo: 'Categoria', oQueE: 'Reúne os itens do mesmo tipo.', quandoUsar: 'Procure o item dentro da categoria dele.' },
    { id: 'cardapio.categoria-editar', titulo: 'Editar categoria', oQueE: 'Muda o nome e a descrição da categoria.', quandoUsar: 'Use para corrigir o texto que o cliente lê.' },
    { id: 'cardapio.copiar', titulo: 'Copiar para outra loja', oQueE: 'Copia a categoria ou o item para outra loja sua.', quandoUsar: 'Use quando duas lojas vendem o mesmo item.' },
    { id: 'cardapio.disponivel', titulo: 'Interruptor do item', oQueE: 'Liga ou desliga a venda do item.', quandoUsar: 'Desligue quando o item acabar.' },
    { id: 'cardapio.item-editar', titulo: 'Editar item', oQueE: 'Muda o nome, o preço e as opções do item.', quandoUsar: 'Use para mudar o preço ou corrigir um texto.' },
    { id: 'cardapio.item-novo', titulo: 'Adicionar item', oQueE: 'Cria um item dentro da categoria.', quandoUsar: 'Use quando a loja começa a vender algo novo.' },
  ],
  tarefas: [
    {
      id: 'cardapio-categoria', tela: 'cardapio', titulo: 'Criar uma categoria', permissao: 'cardapio:gerir',
      palavras: 'nova adicionar cadastrar seção tipo pizzas bebidas',
      passos: [
        { alvo: 'cardapio.categoria-nova', texto: 'Toque em Nova categoria.', avancaSozinho: true, seFaltar: 'Abra a aba Cardápio.' },
        { alvo: 'cardapio.categoria-nome', texto: 'Digite o nome da categoria. Exemplo: Bebidas.' },
        { alvo: 'cardapio.categoria-salvar', texto: 'Toque em Salvar.' },
      ],
    },
    {
      id: 'cardapio-item', tela: 'cardapio', titulo: 'Adicionar um item ao cardápio', permissao: 'cardapio:gerir',
      palavras: 'novo criar cadastrar produto prato bebida colocar',
      passos: [
        { alvo: 'cardapio.item-novo', texto: 'Ache a categoria do item. Toque em Adicionar item.', avancaSozinho: true, seFaltar: 'Crie uma categoria primeiro. O item fica dentro dela.' },
        { alvo: 'cardapio.item-nome', texto: 'Digite o nome do item.' },
        { alvo: 'cardapio.item-preco', texto: 'Digite o preço. Confira os centavos.' },
        { alvo: 'cardapio.item-salvar', texto: 'Toque em Salvar.' },
      ],
    },
    {
      id: 'cardapio-preco', tela: 'cardapio', titulo: 'Mudar o preço de um item', permissao: 'cardapio:gerir',
      palavras: 'alterar trocar editar aumentar baixar valor produto prato corrigir',
      passos: [
        { alvo: 'cardapio.item-editar', texto: 'Ache o item. Toque no lápis ao lado dele.', avancaSozinho: true, seFaltar: SEM_ITEM },
        { alvo: 'cardapio.item-preco', texto: 'Digite o preço novo. Confira os centavos.' },
        { alvo: 'cardapio.item-salvar', texto: 'Toque em Salvar.' },
      ],
    },
    {
      id: 'cardapio-desligar', tela: 'cardapio', titulo: 'Desligar um item que acabou', permissao: 'cardapio:disponibilidade',
      palavras: 'esgotado esgotou acabou falta faltou pausar parar vender tirar indisponível produto prato',
      passos: [
        { alvo: 'cardapio.disponivel', texto: 'Ache um item ligado. Toque no interruptor dele.', avancaSozinho: true, seFaltar: SEM_ITEM },
        { alvo: 'cardapio.desligar-opcoes', texto: 'Toque em Acabou hoje para o item voltar amanhã. Toque em Desligar até eu religar para o item não voltar sozinho.' },
      ],
    },
  ],
}
