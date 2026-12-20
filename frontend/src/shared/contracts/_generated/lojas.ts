// GERADO POR scripts/gen_contracts a partir de backend/packages/shared/src/contracts/lojas.ts.
// NAO EDITAR A MAO: rode `npm run gen:contracts` no backend.

// Contratos de borda do modulo lojas (fonte unica; o codegen reemite para o front).
// Todo jsonb do banco (cores, endereco) passa por estes schemas (SEC-081).
// Disponibilidade/horarios tem fonte unica nas tabelas normalizadas (regras-negocio/05): nao
// vive mais no perfil da loja (a coluna legada lojas.horarios foi removida na migration 0061).
// Entrega tem fonte unica em zonas_entrega (por loja, operacional): a coluna legada lojas.area_entrega
// foi removida na migration 0062.
import { z } from 'zod'
import { papelMembro } from './enums'
import { DataHoraIso } from './primitivos'

const Hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'cor deve ser #RRGGBB')
export const Cores = z.strictObject({
  primaria: Hex.optional(),
  secundaria: Hex.optional(),
  fundo: Hex.optional(),
  texto: Hex.optional(),
  destaque: Hex.optional(),
})
export type Cores = z.infer<typeof Cores>

export const Endereco = z.strictObject({
  logradouro: z.string().trim().min(1).max(200),
  numero: z.string().trim().min(1).max(20),
  complemento: z.string().trim().max(100).optional(),
  bairro: z.string().trim().min(1).max(100),
  cidade: z.string().trim().min(1).max(100),
  uf: z.string().regex(/^[A-Z]{2}$/),
  cep: z.string().regex(/^\d{8}$/),
})
export type Endereco = z.infer<typeof Endereco>

const NomeLoja = z.string().trim().min(2).max(100)
/** Sigla que abre o código do pedido (KEN-261215-001). Única na conta; o servidor sugere uma pelo nome. */
export const SiglaLoja = z
  .string()
  .trim()
  .transform((v) => v.toUpperCase())
  .pipe(z.string().regex(/^[A-Z0-9]{2,5}$/, 'A sigla leva de 2 a 5 letras ou números, sem espaço'))
// Esquema https e tamanho aqui; host allowlisted e checado no service.
export const LogoUrl = z.url({ protocol: /^https$/ }).max(500)

export const LojaCriarEntrada = z.strictObject({
  nome: NomeLoja,
  endereco: Endereco.optional(),
})
export type LojaCriarEntrada = z.infer<typeof LojaCriarEntrada>

export const LojaAtualizarEntrada = z
  .strictObject({
    nome: NomeLoja.optional(),
    sigla: SiglaLoja.optional(),
    endereco: Endereco.nullable().optional(),
    atende_salao: z.boolean().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'nenhum campo informado' })
export type LojaAtualizarEntrada = z.infer<typeof LojaAtualizarEntrada>

export const LojaBrandingEntrada = z
  .strictObject({ cores: Cores.optional(), logo_url: LogoUrl.nullable().optional() })
  .refine((v) => Object.keys(v).length > 0, { message: 'nenhum campo informado' })
export type LojaBrandingEntrada = z.infer<typeof LojaBrandingEntrada>

/** Resumo de numeros WhatsApp da loja (so contagem; nunca token, hash ou telefone). */
export const NumerosResumo = z.strictObject({
  total: z.number().int().nonnegative(),
  conectados: z.number().int().nonnegative(),
})

/** Forma unica de saida, na lista e no detalhe. Sem conta_id (interno). */
export const LojaSaida = z.strictObject({
  id: z.uuid(),
  nome: z.string(),
  sigla: z.string(),
  logo_url: z.string().nullable(),
  cores: Cores,
  endereco: Endereco.nullable(),
  ativo: z.boolean(),
  // A loja atende no salão (mesas)? Sem isso o menu esconde o Salão.
  atende_salao: z.boolean(),
  // G7: pausa operacional (nao confundir com `ativo` nem com `suspensa` da cobranca) e capacidade.
  pausada: z.boolean(),
  pausada_motivo: z.string().nullable(),
  pausada_ate: DataHoraIso.nullable(),
  capacidade_por_janela: z.number().int().nullable(),
  capacidade_janela_minutos: z.number().int(),
  papel: papelMembro, // papel do usuario nesta loja (dono, ao ver loja inativa da propria conta)
  // Aceita pedido ao vivo agora? Derivado de horarios_funcionamento + excecoes_disponibilidade no
  // servidor (kernel disponibilidade); null quando a loja nao tem faixa de horario cadastrada.
  aberta_agora: z.boolean().nullable(),
  numeros_whatsapp: NumerosResumo,
  criado_em: DataHoraIso,
  atualizado_em: DataHoraIso,
})
export type LojaSaida = z.infer<typeof LojaSaida>

/** Pausar a loja agora: motivo opcional e prazo opcional (pausa que expira sozinha). */
export const LojaPausarEntrada = z.strictObject({
  motivo: z.string().trim().min(1).max(200).nullable().optional(),
  ate: DataHoraIso.nullable().optional(),
})
export type LojaPausarEntrada = z.infer<typeof LojaPausarEntrada>

/** Capacidade por janela: teto de pedidos (null = sem limite) numa faixa movel de M minutos. */
export const LojaCapacidadeEntrada = z.strictObject({
  por_janela: z.number().int().positive().nullable(),
  janela_minutos: z.number().int().min(1).max(1440).optional(),
})
export type LojaCapacidadeEntrada = z.infer<typeof LojaCapacidadeEntrada>

export const LojaListaSaida = z.strictObject({ itens: z.array(LojaSaida) })
export const LojaListaQuery = z.strictObject({
  incluir_inativas: z.enum(['true', 'false']).default('false'),
})
