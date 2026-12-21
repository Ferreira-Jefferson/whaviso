// GERADO POR scripts/gen_contracts a partir de backend/packages/shared/src/contracts/cardapio.ts.
// NAO EDITAR A MAO: rode `npm run gen:contracts` no backend.

// Contratos de borda do cardapio (fonte unica; o codegen reemite para o front).
// Schemas Zod estritos (SEC-081): z.strictObject, tamanhos e enums fechados.
// Dinheiro em centavos (primitivo Centavos). Nenhum schema aceita loja_id: a loja vem do escopo.
import { z } from 'zod'
import { Centavos, DataHoraIso, UuidSchema } from './primitivos'
import { tipoGrupo } from './enums'

// Reusa o enum do kernel (`tamanho|adicional|customizado`); alias local para montar os
// schemas. O tipo publico `TipoGrupo` ja vem de ./enums (nao reexportamos para nao colidir).
const TipoGrupo = tipoGrupo

const nome = z.string().trim().min(1).max(80)
const descricao = z.string().trim().max(500)
const ordemInt = z.number().int().min(0).max(1_000_000)

// ---------------------------------------------------------------- programacao
// Janelas semanais em America/Sao_Paulo. dias: 0=domingo..6=sabado. fim e exclusivo; fim < inicio
// cruza a meia-noite (a janela pertence ao dia de inicio e continua ate o fim no dia seguinte).
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'use HH:MM')
// `fim` aceita 24:00 (fim do dia): é como se marca o dia inteiro, de 00:00 a 24:00.
const hhmmFim = z.union([hhmm, z.literal('24:00')])
export const Janela = z
  .strictObject({
    dias: z.array(z.number().int().min(0).max(6)).min(1).max(7),
    inicio: hhmm,
    fim: hhmmFim,
  })
  .refine((j) => j.inicio !== j.fim, { message: 'início e fim não podem ser iguais', path: ['fim'] })
  .refine((j) => new Set(j.dias).size === j.dias.length, { message: 'dias repetidos', path: ['dias'] })
export type Janela = z.infer<typeof Janela>

export const Programacao = z.strictObject({ janelas: z.array(Janela).min(1).max(14) })
export type Programacao = z.infer<typeof Programacao>

// ---------------------------------------------------------------- reordenacao
export const ReordenarEntrada = z.strictObject({
  ids: z.array(UuidSchema).min(1).max(500),
})

// ---------------------------------------------------------------- opcoes
export const OpcaoCriar = z.strictObject({
  nome,
  preco_centavos: Centavos.default(0),
  padrao: z.boolean().default(false),
  ordem: ordemInt.optional(),
})
export type OpcaoCriar = z.infer<typeof OpcaoCriar>
export const OpcaoAtualizar = z
  .strictObject({
    nome: nome.optional(),
    preco_centavos: Centavos.optional(),
    padrao: z.boolean().optional(),
    ativo: z.boolean().optional(),
    ordem: ordemInt.optional(),
  })
  .refine((o) => Object.keys(o).length > 0, { message: 'nenhum campo informado' })
export type OpcaoAtualizar = z.infer<typeof OpcaoAtualizar>

export const OpcaoSaida = z.strictObject({
  id: UuidSchema,
  grupo_id: UuidSchema,
  nome: z.string(),
  preco_centavos: Centavos,
  padrao: z.boolean(),
  ativo: z.boolean(),
  esgotado_ate: DataHoraIso.nullable(),
  ordem: z.number().int(),
  disponivel: z.boolean(),
})
export type OpcaoSaida = z.infer<typeof OpcaoSaida>

// ---------------------------------------------------------------- grupos
export const GrupoCriar = z.strictObject({
  nome,
  tipo: TipoGrupo.default('customizado'),
  obrigatorio: z.boolean().default(false),
  min_escolhas: z.number().int().min(0).max(99).optional(),
  max_escolhas: z.number().int().min(1).max(99).nullable().default(null),
  aplica_a_opcao_id: UuidSchema.nullable().default(null),
  ordem: ordemInt.optional(),
  opcoes: z.array(OpcaoCriar).max(60).default([]),
})
export type GrupoCriar = z.infer<typeof GrupoCriar>
export const GrupoAtualizar = z
  .strictObject({
    nome: nome.optional(),
    tipo: TipoGrupo.optional(),
    obrigatorio: z.boolean().optional(),
    min_escolhas: z.number().int().min(0).max(99).optional(),
    max_escolhas: z.number().int().min(1).max(99).nullable().optional(),
    aplica_a_opcao_id: UuidSchema.nullable().optional(),
    ativo: z.boolean().optional(),
    ordem: ordemInt.optional(),
  })
  .refine((o) => Object.keys(o).length > 0, { message: 'nenhum campo informado' })
export type GrupoAtualizar = z.infer<typeof GrupoAtualizar>

export const Impacto = z.strictObject({ grupo_id: UuidSchema, nome: z.string() })
export type Impacto = z.infer<typeof Impacto>
export const GrupoSaida = z.strictObject({
  id: UuidSchema,
  nome: z.string(),
  tipo: TipoGrupo,
  obrigatorio: z.boolean(),
  min_escolhas: z.number().int(),
  max_escolhas: z.number().int().nullable(),
  aplica_a_opcao_id: UuidSchema.nullable(),
  ativo: z.boolean(),
  ordem: z.number().int(),
  opcoes: z.array(OpcaoSaida),
})
export type GrupoSaida = z.infer<typeof GrupoSaida>
/** Mutacoes de grupo/opcao avisam o que ficou pendurado (add-ons de tamanho desativado). */
export const GrupoMutacaoSaida = GrupoSaida.extend({ impactos: z.array(Impacto) })
export const OpcaoMutacaoSaida = OpcaoSaida.extend({ impactos: z.array(Impacto) })
export const GruposSaida = z.strictObject({ grupos: z.array(GrupoSaida) })

// ---------------------------------------------------------------- categorias
export const CategoriaCriar = z.strictObject({
  nome,
  descricao: descricao.nullable().default(null),
  programacao: Programacao.nullable().default(null),
  ordem: ordemInt.optional(),
})
export const CategoriaAtualizar = z
  .strictObject({
    nome: nome.optional(),
    descricao: descricao.nullable().optional(),
    programacao: Programacao.nullable().optional(),
    ativo: z.boolean().optional(),
    ordem: ordemInt.optional(),
  })
  .refine((o) => Object.keys(o).length > 0, { message: 'nenhum campo informado' })

export const VinculoCategoria = z.strictObject({ grupo_id: UuidSchema, ordem: ordemInt.default(0) })
export const CategoriaGruposEntrada = z.strictObject({ grupos: z.array(VinculoCategoria).max(60) })

export const CategoriaSaida = z.strictObject({
  id: UuidSchema,
  nome: z.string(),
  descricao: z.string().nullable(),
  programacao: Programacao.nullable(),
  ativo: z.boolean(),
  ordem: z.number().int(),
  grupos: z.array(z.strictObject({ grupo_id: UuidSchema, ordem: z.number().int() })),
})
export type CategoriaSaida = z.infer<typeof CategoriaSaida>

// ---------------------------------------------------------------- itens
export const ImagemUrl = z.string().trim().max(2048).url()
export const ItemCriar = z.strictObject({
  categoria_id: UuidSchema,
  nome,
  descricao: descricao.nullable().default(null),
  preco_centavos: Centavos.default(0),
  /** Preço 0 só vale se o preço vem dos tamanhos. A tela marca true ao escolher o grupo de tamanhos. Não é gravado. */
  preco_por_tamanho: z.boolean().optional(),
  imagem_url: ImagemUrl.nullable().default(null),
  sugerivel: z.boolean().default(false),
  /** true = o item só sai por encomenda com data; pedido para agora é recusado. */
  so_encomenda: z.boolean().default(false),
  /** Dias/horários em que o item aparece (America/Sao_Paulo). null = sempre. */
  programacao: Programacao.nullable().default(null),
  ordem: ordemInt.optional(),
})
export const ItemAtualizar = z
  .strictObject({
    categoria_id: UuidSchema.optional(),
    nome: nome.optional(),
    descricao: descricao.nullable().optional(),
    preco_centavos: Centavos.optional(),
    preco_por_tamanho: z.boolean().optional(),
    imagem_url: ImagemUrl.nullable().optional(),
    sugerivel: z.boolean().optional(),
    so_encomenda: z.boolean().optional(),
    programacao: Programacao.nullable().optional(),
    ativo: z.boolean().optional(),
    ordem: ordemInt.optional(),
  })
  .refine((o) => Object.keys(o).length > 0, { message: 'nenhum campo informado' })

// Excecao por item: incluir=true acrescenta grupo que a categoria nao tem; false remove herdado.
export const ExcecaoItem = z.strictObject({
  grupo_id: UuidSchema,
  incluir: z.boolean(),
  ordem: ordemInt.default(0),
})
export type ExcecaoItem = z.infer<typeof ExcecaoItem>
export const ItemGruposEntrada = z.strictObject({ excecoes: z.array(ExcecaoItem).max(60) })

export const ItemSaida = z.strictObject({
  id: UuidSchema,
  categoria_id: UuidSchema,
  nome: z.string(),
  descricao: z.string().nullable(),
  preco_centavos: Centavos,
  imagem_url: z.string().nullable(),
  sugerivel: z.boolean(),
  so_encomenda: z.boolean(),
  programacao: Programacao.nullable(),
  ativo: z.boolean(),
  esgotado_ate: DataHoraIso.nullable(),
  ordem: z.number().int(),
  disponivel: z.boolean(),
  excecoes: z.array(z.strictObject({ grupo_id: UuidSchema, incluir: z.boolean(), ordem: z.number().int() })),
})
export type ItemSaida = z.infer<typeof ItemSaida>
export const ItemMutacaoSaida = ItemSaida.extend({ excecoes_resetadas: z.boolean() })

// Copiar itens (com as escolhas do cliente) para outra loja da mesma conta.
export const CopiarItensEntrada = z.strictObject({
  loja_destino_id: UuidSchema,
  item_ids: z.array(UuidSchema).min(1).max(200),
})
// ---------------------------------------------------------------- aplicar importacao (lote)
// POST /cardapio/importacao/aplicar: cria categorias, itens, grupos e opcoes de uma importacao
// aprovada numa transacao unica (tudo ou nada). Mesmo formato do lote que a importacao devolve.
export const ImportacaoAplicarOpcao = z.strictObject({ nome, preco_centavos: Centavos })
export const ImportacaoAplicarGrupo = z.strictObject({
  nome,
  tipo: z.literal('customizado'),
  obrigatorio: z.boolean(),
  min_escolhas: z.number().int().min(0).max(99),
  max_escolhas: z.number().int().min(1).max(99).nullable(),
  opcoes: z.array(ImportacaoAplicarOpcao).max(60),
})
export const ImportacaoAplicarItem = z.strictObject({
  nome,
  descricao: descricao.nullable(),
  preco_centavos: Centavos,
  grupos: z.array(ImportacaoAplicarGrupo).max(20),
})
export const ImportacaoAplicarCategoria = z.strictObject({
  /** Categoria que a loja ja tem: os itens entram nela em vez de criar outra com o mesmo nome. */
  categoria_id: UuidSchema.optional(),
  nome,
  descricao: descricao.nullable(),
  itens: z.array(ImportacaoAplicarItem).max(300),
})
export const ImportacaoAplicarEntrada = z.strictObject({
  categorias: z.array(ImportacaoAplicarCategoria).min(1).max(50),
})
export type ImportacaoAplicarEntrada = z.infer<typeof ImportacaoAplicarEntrada>
export const ImportacaoAplicarSaida = z.strictObject({
  categorias: z.number().int(),
  itens: z.number().int(),
  grupos: z.number().int(),
})
export type ImportacaoAplicarSaida = z.infer<typeof ImportacaoAplicarSaida>

export const CopiarItensSaida = z.strictObject({
  copiados: z.number().int(),
  ignorados: z.number().int(),
  itens: z.array(z.strictObject({ origem_id: UuidSchema, id: UuidSchema })),
})
export type CopiarItensSaida = z.infer<typeof CopiarItensSaida>

// ---------------------------------------------------------------- disponibilidade
export const DisponibilidadeEntrada = z
  .strictObject({
    ativo: z.boolean().optional(),
    /** Instante (futuro) ate quando fica indisponivel; null limpa. */
    esgotado_ate: DataHoraIso.nullable().optional(),
    /** Atalho "esgotado hoje": fim do dia em America/Sao_Paulo. false limpa. */
    esgotado_hoje: z.boolean().optional(),
  })
  .refine((o) => Object.keys(o).length > 0, { message: 'nenhum campo informado' })
  .refine((o) => !(o.esgotado_hoje !== undefined && o.esgotado_ate !== undefined), {
    message: 'use esgotado_hoje OU esgotado_ate',
    path: ['esgotado_ate'],
  })
export type DisponibilidadeEntrada = z.infer<typeof DisponibilidadeEntrada>
export const DisponibilidadeSaida = z.strictObject({
  id: UuidSchema,
  ativo: z.boolean(),
  esgotado_ate: DataHoraIso.nullable(),
  disponivel: z.boolean(),
  impactos: z.array(Impacto),
})

// ---------------------------------------------------------------- arvore resolvida
export const GrupoResolvido = z.strictObject({
  id: UuidSchema,
  nome: z.string(),
  tipo: TipoGrupo,
  obrigatorio: z.boolean(),
  min_escolhas: z.number().int(),
  max_escolhas: z.number().int().nullable(),
  aplica_a_opcao_id: UuidSchema.nullable(),
  ordem: z.number().int(),
  /** De onde veio o grupo efetivo: herdado da categoria ou acrescentado por excecao do item. */
  origem: z.enum(['categoria', 'item']),
  opcoes: z.array(OpcaoSaida),
})
export type GrupoResolvido = z.infer<typeof GrupoResolvido>
export const ItemResolvido = ItemSaida.extend({
  /** Pedivel agora: item disponivel, categoria ativa e dentro da programacao. */
  pedivel: z.boolean(),
  grupos: z.array(GrupoResolvido),
})
export type ItemResolvido = z.infer<typeof ItemResolvido>
export const CategoriaResolvida = CategoriaSaida.extend({
  disponivel_agora: z.boolean(),
  itens: z.array(ItemResolvido),
})
export type CategoriaResolvida = z.infer<typeof CategoriaResolvida>
export const CardapioResolvidoSaida = z.strictObject({
  gerado_em: DataHoraIso,
  categorias: z.array(CategoriaResolvida),
})
export type CardapioResolvidoSaida = z.infer<typeof CardapioResolvidoSaida>
