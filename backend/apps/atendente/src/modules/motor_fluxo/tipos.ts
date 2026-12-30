// Tipos do motor deterministico do pedido (AT-motor-min). SEM LLM: o grafo decide por
// botao/regra. O node ENTENDE e PROPOE (SaidaNode: proximo + mensagens + efeitos); o MOTOR
// efetiva (ver HARNESS-ATENDENTE.md, fronteira sagrada). Aqui ficam so os contratos de dados
// do turno; a logica mora nos nodes e no service.
import type { DadosDisponibilidade } from '@whaviso/shared/disponibilidade'
import { z } from 'zod'
import type { ModoAtendente } from '@whaviso/shared/disponibilidade'

/** Uma linha do carrinho em construcao (referencias opacas; o preco e calculado no servidor). */
export const LinhaCarrinho = z
  .object({
    item_id: z.string().uuid(),
    quantidade: z.number().int().min(1).max(50),
    opcoes_ids: z.array(z.string().uuid()).max(30),
  })
  .strict()
export type LinhaCarrinho = z.infer<typeof LinhaCarrinho>

/**
 * Estado do fluxo, persistido em `conversas.contexto` (jsonb). O motor e o unico que escreve.
 * `etapa` e o node atual; os demais campos sao o rascunho e o scratch da etapa. `apresentados`
 * guarda os ids que ESTE motor ofereceu no ultimo menu: a resposta numerica mapeia por posicao
 * e o id e revalidado contra a loja (o id vindo do cliente e entrada nao confiavel, SEC-002).
 */
export const EstadoFluxo = z
  .object({
    etapa: z.string().min(1),
    carrinho: z.array(LinhaCarrinho).max(50).default([]),
    apresentados: z.array(z.string()).max(50).default([]),
    categoria_id: z.string().uuid().nullable().default(null),
    item_id: z.string().uuid().nullable().default(null),
    /** fila de grupos a perguntar do item em construcao ([0] = grupo atual). */
    grupos_pendentes: z.array(z.string().uuid()).max(30).default([]),
    /** opcoes ja escolhidas no grupo ATUAL (acumula ate o minimo/maximo). */
    opcoes_grupo: z.array(z.string().uuid()).max(30).default([]),
    /** todas as opcoes ja fechadas do item em construcao. */
    opcoes_ids: z.array(z.string().uuid()).max(30).default([]),
    endereco_id: z.string().uuid().nullable().default(null),
    /** sub-passo de texto livre aguardado no cadastro de endereco novo. */
    aguardando: z
      .enum(['endereco_bairro', 'endereco_rua', 'endereco_cidade', 'encomenda_tipo', 'encomenda_data', 'encomenda_data_ok', 'pagamento_troco'])
      .nullable()
      .default(null),
    /** rua e número já informados, enquanto o atendente pede o CEP ou a cidade. */
    rua_rascunho: z.string().max(200).nullable().default(null),
    /** instante (ISO, UTC) da encomenda combinada com o cliente; null = pedido para agora. */
    agendado_para: z.string().datetime().nullable().default(null),
    /** bairro ja escolhido do endereco novo em construcao (resolve a zona/taxa). */
    bairro_rascunho: z.string().max(120).nullable().default(null),
    pagamento: z.enum(['pix', 'dinheiro', 'cartao']).nullable().default(null),
    /** Valor da nota que o cliente entrega no pagamento em dinheiro (centavos). Null/ausente = sem troco. */
    troco_para_centavos: z.number().int().min(1).max(100_000_00).nullable().optional(),
    pedido_id: z.string().uuid().nullable().default(null),
    codigo: z.string().nullable().default(null),
    falhas: z.number().int().min(0).default(0),
    /**
     * Versao do fluxo FIXADA nesta conversa (uuid de uma versao publicada ou `padrao`). null = ainda
     * nao fixada: o motor fixa no primeiro turno. Fixar garante que a conversa termina na versao em
     * que comecou, mesmo que a loja publique outra no meio (contrato de API-fluxo).
     */
    fluxo_versao_id: z.string().min(1).nullable().default(null),
    /**
     * Cliente suspeito ja passado para uma pessoa nesta conversa. Vive no contexto porque o painel,
     * ao devolver a conversa, so muda o status: o contexto fica. Assim o robo nao passa de novo.
     */
    suspeito_tratado: z.boolean().optional(),
    /** A conversa já recebeu o aviso de que a loja não está recebendo pedidos (um por período). */
    aviso_fora_do_ar: z.boolean().optional(),
  })
  .strict()
export type EstadoFluxo = z.infer<typeof EstadoFluxo>

export const ETAPA_INICIAL = 'saudacao'

export function estadoInicial(): EstadoFluxo {
  return EstadoFluxo.parse({ etapa: ETAPA_INICIAL })
}

/** Evento do turno ja normalizado (texto livre ou id de botao/lista opaco). */
export interface EventoTurno {
  readonly tipo: 'texto' | 'botao' | 'outro'
  /** texto livre do cliente, trim; null fora de texto. */
  readonly texto: string | null
  /** id opaco do botao/lista escolhido; null fora de interativo. */
  readonly botaoId: string | null
}

/** Loja no contexto do turno (so o que o motor usa). */
export interface LojaCtx {
  readonly id: string
  readonly nome: string
  /** Modo do atendente AGORA, derivado da disponibilidade da loja: atendimento|agendamento|fechado. */
  readonly modo: ModoAtendente
  /** Pausa operacional em vigor agora (G7, migration 0053): nao aceita pedido novo enquanto durar. */
  readonly pausada_agora: boolean
  /** Desativada pelo dono ou suspensa pela plataforma: não recebe pedido. */
  readonly fora_do_ar?: boolean
}

/** Cliente no contexto do turno. */
export interface ClienteCtx {
  readonly id: string
  readonly nome: string | null
  readonly telefone_hash: string
  /** Marca da loja: tentou golpe antes. O robo passa a conversa para uma pessoa (uma vez). */
  readonly suspeito?: boolean
}

/** Grupo de opcoes efetivo de um item. */
export interface GrupoCtx {
  readonly id: string
  readonly nome: string
  readonly obrigatorio: boolean
  readonly min_escolhas: number
  readonly max_escolhas: number | null
  readonly aplica_a_opcao_id: string | null
  readonly ordem: number
  readonly opcoes: readonly OpcaoCtx[]
}
export interface OpcaoCtx {
  readonly id: string
  readonly grupo_id: string
  readonly nome: string
  readonly preco_centavos: number
}
export interface ItemCtx {
  readonly id: string
  readonly categoria_id: string
  readonly nome: string
  readonly preco_centavos: number
  /** true = o item só sai por encomenda com data: o pedido não pode ser para agora. */
  readonly so_encomenda?: boolean
  /** Saldo do item com contador de estoque; ausente ou null = sem limite. */
  readonly saldo?: number | null
}
export interface CategoriaCtx {
  readonly id: string
  readonly nome: string
}

/** Snapshot do cardapio vivo da loja, lido a cada turno (nunca cache). */
export interface CardapioCtx {
  readonly categorias: readonly CategoriaCtx[]
  /** itens disponiveis por categoria_id. */
  readonly itensPorCategoria: ReadonlyMap<string, readonly ItemCtx[]>
  /** itens disponiveis por id (revalidacao de escolha e resumo do carrinho). */
  readonly itensPorId: ReadonlyMap<string, ItemCtx>
  /** grupos efetivos por item_id (ja resolvida a heranca categoria -> item). */
  readonly gruposPorItem: ReadonlyMap<string, readonly GrupoCtx[]>
}

/** Regras de encomenda da loja, lidas de `agendamento_config` (mesma fonte da api). */
export interface ConfigEncomenda {
  readonly antecedenciaHoras: number | null
  readonly sinalPercentual: number | null
}

/** Entrada selada que o motor injeta no node (TEntrada do NodeContract). */
export interface EntradaTurno {
  readonly evento: EventoTurno
  readonly estado: EstadoFluxo
  readonly loja: LojaCtx
  readonly cliente: ClienteCtx
  readonly cardapio: CardapioCtx
  /** endereco anterior do cliente (base do "repetir ultimo"); null se nao ha. */
  readonly ultimoEnderecoId: string | null
  /** bairro do ultimo endereco (checagem de area ao repetir); null se nao ha/sem bairro. */
  readonly ultimoEnderecoBairro: string | null
  /** bairros das zonas de entrega ATIVAS da loja (area atendida). Vazio = sem restricao de area. */
  readonly zonasBairros: readonly string[]
  /** Regras de encomenda da loja (antecedência e sinal). null = a loja não configurou encomenda. */
  readonly encomenda: ConfigEncomenda | null
  /** A loja só tem zona de área (raio ou polígono), sem zona de bairro: o ponto do endereço sai do CEP ou da cidade. */
  readonly pedeCidadeOuCep: boolean
  /** O último endereço do cliente fica fora de toda zona da loja que resolve por área (só com certeza). */
  readonly ultimoEnderecoForaDaArea?: boolean
  /** a loja tem chave Pix ativa? Sem chave, o atendente nao oferece o botao Pix. */
  readonly pixDisponivel: boolean
  /** status VIVO do pedido corrente da conversa (estado.pedido_id); null se nao ha pedido. */
  readonly pedidoStatus: string | null
  readonly agora: Date
  /** Horários e exceções da loja, para conferir a data de um pedido agendado. */
  readonly disponibilidade?: DadosDisponibilidade
  /** Data e hora que a LLM leu da mensagem quando o leitor determinístico não entendeu. Só o motor preenche; o node pede a confirmação do cliente. */
  readonly quandoSugerido?: Date | null
}

/** Config vazia padrao dos nodes deterministicos (sem parametro). */
export const ConfigVazia = z.object({}).strict()
export type ConfigVazia = z.infer<typeof ConfigVazia>
