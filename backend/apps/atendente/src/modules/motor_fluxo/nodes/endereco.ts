// Node `endereco`: resolve o endereco da entrega e aplica o gate de area.
//   - botao "Ultimo endereco" -> reusa o ultimo endereco do cliente (id/bairro vindos do contexto,
//     que o motor carregou para ESTE cliente). Se o bairro nao esta numa zona ativa da loja (e a
//     loja tem zonas), e fora da area: resposta fixa de recusa e oferece informar outro endereco.
//   - botao "Informar outro" / loja sem endereco previo -> cadastra um novo: escolhe o BAIRRO numa
//     lista de zonas (resolve zona/taxa e restringe a area) e depois informa a rua; sem zonas,
//     informa o endereco por texto (taxa 0, sem restricao).
// A taxa e calculada no motor na criacao do pedido (zona por bairro). SEM LLM.
import type { NodeContract, SaidaNode } from '@whaviso/shared/contracts'
import { efeitoCriarEndereco, efeitoEstado, saida, texto } from '../acoes'
import { FORA_DA_AREA, iniciarEnderecoNovo, menuBairros, promptPagamento, reapresentar, sinalDaConversa } from '../comum'
import { escolherDaLista } from '../entrada'
import { escolherNoTurno, opcoesBairros } from '../opcoes'
import { BOTAO_END_NOVO, BOTAO_END_ULTIMO } from '../ids'
import { ConfigVazia, type EntradaTurno, type EstadoFluxo } from '../tipos'


export const enderecoNode: NodeContract<ConfigVazia, EntradaTurno> = {
  tipo: 'endereco',
  usaLlm: false,
  configSchema: ConfigVazia,
  async executar(entrada) {
    const { estado } = entrada
    if (estado.aguardando === 'endereco_bairro') return escolherBairro(entrada)
    if (estado.aguardando === 'endereco_rua') return informarRua(entrada)
    if (estado.aguardando === 'endereco_cidade') return informarCidadeOuCep(entrada)
    return decidir(entrada)
  },
}

/** Decisao inicial: usar o ultimo endereco (com gate de area) ou informar um novo. */
function decidir(entrada: EntradaTurno): SaidaNode {
  const { estado, ultimoEnderecoId, ultimoEnderecoBairro, zonasBairros, pixDisponivel } = entrada
  const sinal = sinalDaConversa(entrada)

  const escolha = escolherNoTurno(entrada)

  if (escolha === BOTAO_END_ULTIMO && ultimoEnderecoId) {
    if (entrada.ultimoEnderecoForaDaArea || foraDaArea(zonasBairros, ultimoEnderecoBairro)) {
      const inicio = iniciarEnderecoNovo(estado, zonasBairros)
      return saida(inicio.proximo, [texto(`${FORA_DA_AREA} Vamos tentar outro endereço.`), ...inicio.mensagens], inicio.efeitos)
    }
    const proximo: EstadoFluxo = { ...estado, etapa: 'pagamento', endereco_id: ultimoEnderecoId, aguardando: null, falhas: 0 }
    return saida('pagamento', [promptPagamento(pixDisponivel, sinal)], [efeitoEstado(proximo)])
  }

  if (escolha === BOTAO_END_NOVO) return iniciarEnderecoNovo(estado, zonasBairros)

  return reapresentar(estado, texto('Toque em "Último endereço" ou "Informar outro" para seguir.'))
}

/** Escolha do bairro (so bairros atendidos sao ofertados: isso ja garante que esta na area). */
function escolherBairro(entrada: EntradaTurno): SaidaNode {
  const { evento, estado, zonasBairros } = entrada
  const bairro = escolherDaLista(evento, estado.apresentados, opcoesBairros(zonasBairros))
  if (!bairro || !zonasBairros.includes(bairro)) {
    const menu = menuBairros(zonasBairros)
    return reapresentar({ ...estado, apresentados: menu.ids }, texto(menu.texto))
  }
  const proximo: EstadoFluxo = { ...estado, aguardando: 'endereco_rua', bairro_rascunho: bairro, apresentados: [], falhas: 0 }
  return saida('endereco', [texto(`Ótimo, entregamos no ${bairro}. Agora informe a rua e o número:`)], [efeitoEstado(proximo)])
}

/** Recebe a rua/numero por texto e cria o endereco (com o bairro ja escolhido, se houve). */
function informarRua(entrada: EntradaTurno): SaidaNode {
  const { evento, estado, pixDisponivel, pedeCidadeOuCep } = entrada
  const rua = evento.texto
  if (!rua || rua.length < 4) {
    return reapresentar(estado, texto('Não entendi. Informe a rua e o número:'))
  }
  // Loja só com zona por raio ou polígono: sem bairro na lista, a rua sozinha não acha o ponto
  // certo (a cidade da loja pode não ser a do cliente). Pede o CEP, ou a cidade se ele não souber.
  if (pedeCidadeOuCep) {
    const pedir: EstadoFluxo = { ...estado, aguardando: 'endereco_cidade', rua_rascunho: rua.slice(0, 200), apresentados: [], falhas: 0 }
    return saida('endereco', [texto(PEDIR_CEP)], [efeitoEstado(pedir)])
  }
  const proximo: EstadoFluxo = { ...estado, etapa: 'pagamento', aguardando: null, apresentados: [], falhas: 0 }
  // criar_endereco seta estado.endereco_id no motor (merge sobre o estado acima).
  return saida('pagamento', [promptPagamento(pixDisponivel, sinalDaConversa(entrada))], [efeitoEstado(proximo), efeitoCriarEndereco(rua, estado.bairro_rascunho)])
}

const PEDIR_CEP = 'Qual é o CEP da entrega? Se não souber, informe a cidade.'

/** Lê o CEP (8 dígitos) ou, sem CEP, o nome da cidade, e cria o endereço com a rua já informada. */
function informarCidadeOuCep(entrada: EntradaTurno): SaidaNode {
  const { evento, estado, pixDisponivel } = entrada
  const bruto = (evento.texto ?? '').trim()
  const digitos = bruto.replace(/\D/g, '')
  const rua = estado.rua_rascunho
  let local: { cep?: string; cidade?: string } | null = null
  if (digitos.length === 8 && /^[\d\s.-]+$/.test(bruto)) local = { cep: digitos }
  else if (/^\p{L}[\p{L}\s.'-]{2,79}$/u.test(bruto)) local = { cidade: bruto }
  if (!rua || !local) {
    return reapresentar(estado, texto(`Não entendi. ${PEDIR_CEP}`))
  }
  const proximo: EstadoFluxo = { ...estado, etapa: 'pagamento', aguardando: null, rua_rascunho: null, apresentados: [], falhas: 0 }
  return saida('pagamento', [promptPagamento(pixDisponivel, sinalDaConversa(entrada))], [efeitoEstado(proximo), efeitoCriarEndereco(rua, estado.bairro_rascunho, { ...local, conferirArea: entrada.pedeCidadeOuCep })])
}

/** Fora da area: a loja tem zonas E o bairro nao esta entre elas (bairro vazio = nao bloqueia aqui). */
function foraDaArea(zonasBairros: readonly string[], bairro: string | null): boolean {
  return zonasBairros.length > 0 && !!bairro && !zonasBairros.includes(bairro)
}
