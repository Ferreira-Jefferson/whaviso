// GERADO POR scripts/gen_contracts a partir de backend/packages/shared/src/contracts/plataforma_templates.ts.
// NAO EDITAR A MAO: rode `npm run gen:contracts` no backend.

// Contratos de borda do modulo plataforma_templates: a operadora cadastra no console o template de
// campanha que a Meta aprovou; a loja so escolhe entre os aprovados. Fonte unica; o codegen
// reemite para o front.
import { z } from 'zod'
import { DataHoraIso, UuidSchema } from './primitivos'

export const templateStatusMeta = ['pendente', 'aprovado', 'rejeitado'] as const
export const TemplateStatusMeta = z.enum(templateStatusMeta)
export type TemplateStatusMeta = z.infer<typeof TemplateStatusMeta>

/** Chave do template de campanha: sempre `camp.` mais um nome curto (ex.: camp.promo_dia). */
const chaveCampanha = z.string().trim().toLowerCase().regex(
  /^camp\.[a-z0-9_]{2,40}$/,
  'Use "camp." e um nome curto com letras, números e _ (ex.: camp.promo_dia)',
)

export const templateCategoriaMeta = ['MARKETING', 'UTILITY', 'AUTHENTICATION'] as const
export const TemplateCategoriaMeta = z.enum(templateCategoriaMeta)
export type TemplateCategoriaMeta = z.infer<typeof TemplateCategoriaMeta>

export const PlataformaTemplateNovo = z.strictObject({
  /** Sem loja_id, o template vale para todas as lojas (padrão da plataforma). */
  loja_id: UuidSchema.nullable().default(null),
  chave: chaveCampanha,
  /** Nome exato que a Meta aprovou (minúsculas, números e _). */
  nome_meta: z.string().trim().regex(/^[a-z0-9_]{1,512}$/, 'Nome da Meta: minúsculas, números e _'),
  idioma: z.string().trim().min(2).max(10).default('pt_BR'),
  /** Nome que a dona vê ao escolher o template (com acento). */
  nome_legivel: z.string().trim().min(2).max(60),
  /** Categoria na Meta: define o filtro de campanha e o preço. */
  categoria_meta: TemplateCategoriaMeta.default('MARKETING'),
  /** Preço estimado por mensagem, em centavos. Sem valor, a tela não mostra custo. */
  preco_envio_centavos: z.number().int().min(0).max(100000).nullable().default(null),
  texto: z.string().trim().min(3).max(1024),
  /** Nomes das variáveis, na ordem de {{1}}, {{2}}... */
  variaveis: z.array(z.string().trim().regex(/^[a-z][a-z0-9_]{0,29}$/)).max(10).default([]),
  status_meta: TemplateStatusMeta.default('aprovado'),
})
export type PlataformaTemplateNovo = z.infer<typeof PlataformaTemplateNovo>

export const PlataformaTemplatePatch = z
  .strictObject({
    status_meta: TemplateStatusMeta.optional(),
    ativo: z.boolean().optional(),
  })
  .refine((d) => d.status_meta !== undefined || d.ativo !== undefined, { message: 'Nada para mudar' })
export type PlataformaTemplatePatch = z.infer<typeof PlataformaTemplatePatch>

export const PlataformaTemplateDTO = z.object({
  id: UuidSchema,
  loja_id: UuidSchema.nullable(),
  loja_nome: z.string().nullable(),
  chave: z.string(),
  nome_meta: z.string(),
  idioma: z.string(),
  nome_legivel: z.string(),
  categoria_meta: TemplateCategoriaMeta,
  preco_envio_centavos: z.number().int().nullable(),
  texto: z.string(),
  variaveis: z.array(z.string()),
  status_meta: TemplateStatusMeta,
  ativo: z.boolean(),
  criado_em: DataHoraIso,
})
export type PlataformaTemplateDTO = z.infer<typeof PlataformaTemplateDTO>

export const PlataformaTemplateLista = z.object({ itens: z.array(PlataformaTemplateDTO) })
export type PlataformaTemplateLista = z.infer<typeof PlataformaTemplateLista>
