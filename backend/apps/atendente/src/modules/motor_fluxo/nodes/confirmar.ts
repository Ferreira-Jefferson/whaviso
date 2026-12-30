// Node `confirmar`: resumo do carrinho ja foi mostrado com os botoes. Aqui so o clique importa:
//   Confirmar      -> segue para o endereco (repetir ultimo ou informar outro)
//   Adicionar mais -> volta a lista de categorias (novo item)
//   Cancelar       -> encerra a conversa sem criar pedido
// Texto livre "confirmar pedido" fora do botao NAO confirma (SEC-061, o motor nunca trata texto livre
// como comando). Excecao: respostas curtas de uma lista fechada ("sim", "ok", "pode", "nao"), ver respostaSimNao. O node em si e SEM LLM: texto que a lista nao reconhece e classificado antes, em service.ts (confirmacao_llm.ts), e vira o clique equivalente.
import type { MensagemProposta, NodeContract, SaidaNode } from '@whaviso/shared/contracts'
import { botoes, efeitoEncerrar, efeitoEstado, saida, texto } from '../acoes'
import { iniciarEnderecoNovo, menuCategorias, reapresentar } from '../comum'
import { botaoIgual, escolherBotao, respostaSimNao } from '../entrada'
import { OPCOES_TIPO_ENCOMENDA } from '../opcoes'
import { resumoCarrinho } from '../resumo'
import { lojaAceitandoAgora } from '@whaviso/shared/disponibilidade'
import { avaliarQuando, textoAntecedencia } from '@whaviso/shared/encomenda'
import { formatarQuando, formatarQuandoComDia, lerQuando } from '../encomenda'
import { BOTAO_CANCELAR, BOTAO_CONFIRMAR, BOTAO_DATA_OK, BOTAO_DATA_OUTRA, BOTAO_ENC_AGORA, BOTAO_ENC_DATA, BOTAO_END_NOVO, BOTAO_END_ULTIMO, BOTAO_MAIS } from '../ids'
import { ConfigVazia, type ConfigEncomenda, type EntradaTurno, type EstadoFluxo } from '../tipos'

export const confirmarNode: NodeContract<ConfigVazia, EntradaTurno> = {
  tipo: 'confirmar',
  usaLlm: false,
  configSchema: ConfigVazia,
  async executar(entrada) {
    const { evento, estado, cardapio, ultimoEnderecoId } = entrada

    // Sub-passos da encomenda (para agora ou data combinada). Cancelar vale em qualquer um.
    if (estado.aguardando === 'encomenda_tipo' && !botaoIgual(evento, BOTAO_CANCELAR)) return escolherTipo(entrada)
    if (estado.aguardando === 'encomenda_data_ok' && !botaoIgual(evento, BOTAO_CANCELAR)) return conferirQuando(entrada)
    if (estado.aguardando === 'encomenda_data' && !botaoIgual(evento, BOTAO_CANCELAR)) return informarQuando(entrada)

    // Respostas curtas em texto ("sim", "ok", "pode", "nao") valem como os botoes Confirmar e Cancelar.
    // Lista fechada e deterministica: "confirmar pedido" e outros textos continuam sem confirmar (SEC-061).
    const resposta = evento.tipo === 'texto' ? respostaSimNao(evento.texto) : null

    if (botaoIgual(evento, BOTAO_CANCELAR) || resposta === 'nao') {
      return saida(null, [texto('Tudo bem, pedido cancelado. Quando quiser, é só chamar.')], [efeitoEncerrar()])
    }

    if (botaoIgual(evento, BOTAO_MAIS)) {
      const menu = menuCategorias(cardapio, 'Claro! Escolha a categoria do próximo item:')
      const proximo: EstadoFluxo = {
        ...estado,
        aguardando: null,
        agendado_para: null,
        etapa: 'pedir_categoria',
        item_id: null,
        grupos_pendentes: [],
        opcoes_ids: [],
        apresentados: menu.ids,
        falhas: 0,
      }
      return saida('pedir_categoria', [texto(menu.texto)], [efeitoEstado(proximo)])
    }

    if (botaoIgual(evento, BOTAO_CONFIRMAR) || resposta === 'sim') {
      if (estado.carrinho.length === 0) {
        const menu = menuCategorias(cardapio, 'Seu carrinho está vazio. Escolha uma categoria:')
        return saida(
          'pedir_categoria',
          [texto(menu.texto)],
          [efeitoEstado({ ...estado, etapa: 'pedir_categoria', apresentados: menu.ids, falhas: 0 })],
        )
      }
      // Item só por encomenda: não há "para agora". Vai direto para a data, mesmo sem regra de encomenda na loja.
      const soEncomenda = nomesSoEncomenda(entrada)
      if (soEncomenda.length > 0) return exigirData(estado, soEncomenda, entrada.encomenda)
      // Loja fechada que aceita agendamento: não existe "para agora", o pedido precisa de dia e hora.
      if (entrada.loja.modo === 'agendamento') return pedirAgendamento(entrada)
      if (entrada.encomenda) return perguntarTipo(estado, entrada.encomenda)
      return irParaEndereco(estado, ultimoEnderecoId, entrada.zonasBairros)
    }

    // Qualquer outra coisa (texto livre, botao desconhecido): reapresenta a pergunta de confirmacao.
    const resumo = resumoCarrinho(cardapio, estado.carrinho)
    return reapresentar(
      estado,
      botoes(`${resumo.texto}\n\nPosso confirmar o pedido?`, [
        { id: BOTAO_CONFIRMAR, rotulo: 'Confirmar' },
        { id: BOTAO_MAIS, rotulo: 'Adicionar mais' },
        { id: BOTAO_CANCELAR, rotulo: 'Cancelar' },
      ]),
    )
  },
}

/** Nomes dos itens do carrinho marcados como só por encomenda (sem repetir). */
function nomesSoEncomenda(entrada: EntradaTurno): string[] {
  const nomes = entrada.estado.carrinho
    .map((l) => entrada.cardapio.itensPorId.get(l.item_id))
    .filter((i) => i?.so_encomenda === true)
    .map((i) => i!.nome)
  return [...new Set(nomes)]
}

/** Pede dia e hora porque a loja está fechada agora. O carrinho fica. */
export function pedirAgendamento(entrada: EntradaTurno): SaidaNode {
  const { estado, mensagem } = agendamentoPendente(entrada)
  return saida('confirmar', [mensagem], [efeitoEstado(estado)])
}

/** Estado e pergunta de quem precisa dar dia e hora antes de fechar o pedido. */
export function agendamentoPendente({ estado, loja }: EntradaTurno): { estado: EstadoFluxo; mensagem: MensagemProposta } {
  return {
    estado: { ...estado, etapa: 'confirmar', aguardando: 'encomenda_data', agendado_para: null, apresentados: [], falhas: 0 },
    mensagem: texto(`A ${loja.nome} está fechada agora, então o pedido precisa ser agendado. ${PEDIR_QUANDO}`),
  }
}

/**
 * Pedido agendado com a loja fechada vale só dentro do horário dela. Loja sem horário cadastrado aceita
 * qualquer horário, para o cliente não ficar sem saída.
 */
function foraDoHorario(entrada: EntradaTurno, quando: Date): boolean {
  const dados = entrada.disponibilidade
  if (entrada.loja.modo !== 'agendamento' || !dados || dados.horarios.length === 0) return false
  return !lojaAceitandoAgora(dados, quando)
}

/** Pula a pergunta "para agora ou encomenda" e pede a data, explicando o porquê. */
function exigirData(estado: EstadoFluxo, nomes: readonly string[], enc: ConfigEncomenda | null): SaidaNode {
  const proximo: EstadoFluxo = { ...estado, aguardando: 'encomenda_data', agendado_para: null, apresentados: [], falhas: 0 }
  const regra = enc?.antecedenciaHoras ? ` Precisa de ${textoAntecedencia(enc.antecedenciaHoras)} de antecedência.` : ''
  const quem = nomes.length === 1 ? `${nomes[0]} é feito` : `${nomes.join(', ')} são feitos`
  return saida('confirmar', [texto(`${quem} só por encomenda.${regra} ${PEDIR_QUANDO}`)], [efeitoEstado(proximo)])
}

function textoTipo(enc: ConfigEncomenda): string {
  const regra = enc.antecedenciaHoras ? ` A encomenda precisa de ${textoAntecedencia(enc.antecedenciaHoras)} de antecedência.` : ''
  return `O pedido é para agora ou é uma encomenda para outro dia?${regra}`
}

/** A loja configurou encomenda: pergunta se o pedido e para agora ou para uma data combinada. */
function perguntarTipo(estado: EstadoFluxo, enc: ConfigEncomenda): SaidaNode {
  const proximo: EstadoFluxo = { ...estado, aguardando: 'encomenda_tipo', agendado_para: null, apresentados: [], falhas: 0 }
  return saida(
    'confirmar',
    [botoes(textoTipo(enc), [{ id: BOTAO_ENC_AGORA, rotulo: 'Para agora' }, { id: BOTAO_ENC_DATA, rotulo: 'Encomenda' }])],
    [efeitoEstado(proximo)],
  )
}

const PEDIR_QUANDO = 'Para qual dia e horário? Por exemplo: 20/12 às 15h, ou amanhã às 10h.'

function escolherTipo(entrada: EntradaTurno): SaidaNode {
  const { evento, estado, ultimoEnderecoId, zonasBairros, encomenda } = entrada
  const escolha = escolherBotao(evento, OPCOES_TIPO_ENCOMENDA)
  if (escolha === BOTAO_ENC_AGORA) {
    if (entrada.loja.modo === 'agendamento') return pedirAgendamento(entrada)
    return irParaEndereco({ ...estado, aguardando: null, agendado_para: null }, ultimoEnderecoId, zonasBairros)
  }
  if (escolha === BOTAO_ENC_DATA) {
    const proximo: EstadoFluxo = { ...estado, aguardando: 'encomenda_data', falhas: 0 }
    return saida('confirmar', [texto(PEDIR_QUANDO)], [efeitoEstado(proximo)])
  }
  return reapresentar(
    estado,
    botoes(encomenda ? textoTipo(encomenda) : 'O pedido é para agora ou é uma encomenda?', [
      { id: BOTAO_ENC_AGORA, rotulo: 'Para agora' },
      { id: BOTAO_ENC_DATA, rotulo: 'Encomenda' },
    ]),
  )
}

/** Le a data e a hora digitadas, recusa antes da antecedencia minima e oferece a primeira data possivel. */
function informarQuando(entrada: EntradaTurno): SaidaNode {
  const { evento, estado, agora, quandoSugerido } = entrada
  const leitura = evento.texto ? lerQuando(evento.texto, agora) : ({ ok: false, motivo: 'sem_data' } as const)
  if (leitura.ok) return aceitarQuando(entrada, leitura.quando, false)
  // O leitor não entendeu e a LLM leu uma data: o cliente confirma antes de a data valer.
  if (quandoSugerido && leitura.motivo !== 'invalida') return aceitarQuando(entrada, quandoSugerido, true)
  const dica =
    leitura.motivo === 'sem_hora'
      ? 'Faltou o horário.'
      : leitura.motivo === 'invalida'
        ? 'Essa data ou hora não existe.'
        : 'Não entendi a data.'
  return reapresentar(estado, texto(`${dica} ${PEDIR_QUANDO}`))
}

/** Aplica a regra de antecedência. Data da LLM pede confirmação; data lida pelo leitor segue direto. */
function aceitarQuando(entrada: EntradaTurno, quando: Date, pedirConfirmacao: boolean): SaidaNode {
  const { estado, agora, encomenda, ultimoEnderecoId, zonasBairros } = entrada
  const r = avaliarQuando(quando, agora, encomenda?.antecedenciaHoras ?? null)
  if (!r.ok) {
    const horas = encomenda?.antecedenciaHoras
    const msg =
      r.motivo === 'passado'
        ? 'Essa data e hora já passaram.'
        : r.motivo === 'distante'
          ? 'Fazemos encomenda em até 30 dias.'
          : `Só aceitamos encomenda com ${textoAntecedencia(horas ?? 0)} de antecedência. A primeira data possível é ${formatarQuando(r.primeira)}.`
    const sugestao = r.motivo === 'antecedencia' ? ' Responda com essa data ou outra mais distante.' : ' Informe outra data e horário.'
    return reapresentar({ ...estado, aguardando: 'encomenda_data', agendado_para: null }, texto(`${msg}${sugestao}`))
  }
  if (foraDoHorario(entrada, quando)) {
    const msg = 'A loja não atende nesse dia e horário. Informe outra data e horário.'
    return reapresentar({ ...estado, aguardando: 'encomenda_data', agendado_para: null }, texto(msg))
  }
  if (pedirConfirmacao) {
    const proximo: EstadoFluxo = { ...estado, aguardando: 'encomenda_data_ok', agendado_para: quando.toISOString(), falhas: 0 }
    return saida('confirmar', [botoes(perguntaDataOk(quando), BOTOES_DATA_OK)], [efeitoEstado(proximo)])
  }
  const proximo: EstadoFluxo = { ...estado, aguardando: null, agendado_para: quando.toISOString(), falhas: 0 }
  const ir = irParaEndereco(proximo, ultimoEnderecoId, zonasBairros)
  return saida(ir.proximo, [texto(`Combinado: encomenda para ${formatarQuando(quando)}.`), ...ir.mensagens], ir.efeitos)
}

const BOTOES_DATA_OK = [
  { id: BOTAO_DATA_OK, rotulo: 'Está certo' },
  { id: BOTAO_DATA_OUTRA, rotulo: 'Outra data' },
]

function perguntaDataOk(quando: Date): string {
  return `Entendi: encomenda para ${formatarQuandoComDia(quando)}. Está certo?`
}

/** Resposta à confirmação da data que a LLM leu. Sem resposta clara, repete a pergunta com os botões. */
function conferirQuando(entrada: EntradaTurno): SaidaNode {
  const { evento, estado, agora } = entrada
  const quando = estado.agendado_para ? new Date(estado.agendado_para) : null
  const resposta = evento.tipo === 'texto' ? respostaSimNao(evento.texto) : null
  if (quando && (botaoIgual(evento, BOTAO_DATA_OK) || resposta === 'sim')) {
    return aceitarQuando({ ...entrada, estado: { ...estado, aguardando: 'encomenda_data' } }, quando, false)
  }
  if (botaoIgual(evento, BOTAO_DATA_OUTRA) || resposta === 'nao') {
    const proximo: EstadoFluxo = { ...estado, aguardando: 'encomenda_data', agendado_para: null, falhas: 0 }
    return saida('confirmar', [texto(PEDIR_QUANDO)], [efeitoEstado(proximo)])
  }
  // Uma data nova no lugar da resposta vale como a data pedida de novo.
  if (evento.texto && lerQuando(evento.texto, agora).ok) {
    return informarQuando({ ...entrada, estado: { ...estado, aguardando: 'encomenda_data', agendado_para: null } })
  }
  return reapresentar(estado, botoes(quando ? perguntaDataOk(quando) : PEDIR_QUANDO, BOTOES_DATA_OK))
}

/** Abre a etapa de endereco: se o cliente ja tem endereco, oferece repetir; senao, cadastra um novo. */
function irParaEndereco(estado: EstadoFluxo, ultimoEnderecoId: string | null, zonasBairros: readonly string[]): SaidaNode {
  if (ultimoEnderecoId) {
    const proximo: EstadoFluxo = { ...estado, etapa: 'endereco', aguardando: null, apresentados: [], falhas: 0 }
    return saida(
      'endereco',
      [
        botoes('Vamos à entrega. Usar seu último endereço ou informar outro?', [
          { id: BOTAO_END_ULTIMO, rotulo: 'Último endereço' },
          { id: BOTAO_END_NOVO, rotulo: 'Informar outro' },
        ]),
      ],
      [efeitoEstado(proximo)],
    )
  }
  return iniciarEnderecoNovo(estado, zonasBairros)
}
