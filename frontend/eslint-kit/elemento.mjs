// Elemento de interface escrito à mão quando a biblioteca tem (ou deve ter) a peça.
import { atributo, nomeJsx, relator, valorFixo } from './comum.mjs'

const FIM = 'Se nenhuma peça serve, acrescente uma prop ou variante à peça, ou crie a peça em src/shared/ui (veja frontend/GUIA-UI.md). Padrão que fica no módulo (mapa do ENXAME.md): comentário na linha com kit-excecao: <motivo>.'

const INPUTS = {
  checkbox: 'Use CaixaMarcar (ou Switch para ligar e desligar).',
  radio: 'Opção com nome e preço: OpcaoComPreco. Poucas opções: SegmentedControl ou ChipAlternar.',
  date: 'Use DateInput.',
  tel: 'Use PhoneInput dentro de Field.',
  file: 'Use a peça de envio de arquivo de shared/ui.',
  range: 'Use a peça de controle deslizante de shared/ui.',
}

const PECA_DE = {
  button: 'Ação com texto: Button (botão pequeno: tamanho="sm"; submit no rodapé de janela: <Button type="submit" form={id}>, sem botão escondido). Só ícone: BotaoIcone. Texto sublinhado: LinkTexto. Cartão inteiro clicável: CartaoClicavel. Linha de lista mestre e detalhe: ItemLista. Liga e desliga: ChipAlternar ou Switch. Opções: SegmentedControl ou Tabs. Abrir e fechar: Recolhivel. Carregar mais: CarregarMais.',
  select: 'Use Select, dentro de Field.',
  textarea: 'Use Textarea, dentro de Field. Resposta de conversa ou chamado: CampoMensagem.',
  table: 'Use TableResponsive (vira cartões no celular).',
  dialog: 'Use Dialog ou ConfirmDialog.',
}

const PAPEIS = {
  dialog: 'Use Dialog.',
  alertdialog: 'Use ConfirmDialog.',
  switch: 'Use Switch.',
  tab: 'Use Tabs.',
  checkbox: 'Use CaixaMarcar.',
}

export default {
  meta: { type: 'problem', docs: { description: 'Elemento de interface feito fora da biblioteca.' } },
  create(context) {
    const relatar = relator(context)
    return {
      JSXOpeningElement(node) {
        const nome = nomeJsx(node.name)
        const papel = valorFixo(atributo(node, 'role'))
        if (nome === 'input') {
          const tipo = valorFixo(atributo(node, 'type'))
          if (tipo === 'hidden') return
          const troca = INPUTS[tipo] ?? 'Use Input dentro de Field (CampoBusca para busca, SeletorBusca para achar um registro, MoneyInput para dinheiro, PhoneInput para telefone, DateInput para data).'
          relatar(node, `<input${tipo ? ` type="${tipo}"` : ''}> feito à mão. ${troca} ${FIM}`)
        } else if (nome in PECA_DE) {
          relatar(node, `<${nome}> feito à mão. ${PECA_DE[nome]} ${FIM}`)
        } else if (papel in PAPEIS && nome === nome.toLowerCase()) {
          relatar(node, `role="${papel}" feito à mão em <${nome}>. ${PAPEIS[papel]} ${FIM}`)
        }
      },
    }
  },
}
