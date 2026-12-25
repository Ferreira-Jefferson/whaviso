// Rotas de categorias e itens (e dos vinculos de heranca/excecao). Loja SEMPRE do escopo.
import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { z } from 'zod'
import { TrazerDeLojaEntrada, TrazerDeLojaSaida } from '@whaviso/shared/contracts'
import { ACESSO, aoEditar, lojaDoEscopo } from './contexto'
import {
  CategoriaAtualizar,
  CategoriaCriar,
  CategoriaGruposEntrada,
  CategoriaSaida,
  CopiarItensEntrada,
  CopiarItensSaida,
  ImportacaoAplicarEntrada,
  ImportacaoAplicarSaida,
  ItemAtualizar,
  ItemCriar,
  ItemGruposEntrada,
  ItemMutacaoSaida,
  ItemSaida,
  ParamId,
  ReordenarEntrada,
} from './schemas'
import {
  atualizarCategoria,
  criarCategoria,
  definirGruposDaCategoria,
  reordenarCategorias,
} from './service_categorias'
import { copiarItensParaLoja, trazerCardapioDeLoja } from './service_copia'
import { aplicarImportacao } from './service_importacao'
import { atualizarItem, criarItem, definirExcecoesDoItem } from './service_itens'

const Ok = z.strictObject({ ok: z.literal(true) })

export async function rotasCatalogo(instancia: FastifyInstance): Promise<void> {
  const app = instancia.withTypeProvider<ZodTypeProvider>()
  const editar = { config: ACESSO, preHandler: aoEditar(app) }

  app.post(
    '/categorias',
    { ...editar, schema: { body: CategoriaCriar, response: { 201: CategoriaSaida } } },
    async (req, reply) => reply.status(201).send(await criarCategoria(app.pool, lojaDoEscopo(req), req.body)),
  )
  // Importacao aprovada: tudo numa transacao (ou entra tudo, ou nada).
  app.post(
    '/importacao/aplicar',
    { ...editar, schema: { body: ImportacaoAplicarEntrada, response: { 201: ImportacaoAplicarSaida } } },
    async (req, reply) => reply.status(201).send(await aplicarImportacao(app.pool, lojaDoEscopo(req), req.body)),
  )
  app.put(
    '/categorias/ordem',
    { ...editar, schema: { body: ReordenarEntrada, response: { 200: Ok } } },
    async (req) => {
      await reordenarCategorias(app.pool, lojaDoEscopo(req), req.body.ids)
      return { ok: true as const }
    },
  )
  app.patch(
    '/categorias/:id',
    { ...editar, schema: { params: ParamId, body: CategoriaAtualizar, response: { 200: CategoriaSaida } } },
    async (req) => atualizarCategoria(app.pool, lojaDoEscopo(req), req.params.id, req.body),
  )
  app.put(
    '/categorias/:id/grupos',
    { ...editar, schema: { params: ParamId, body: CategoriaGruposEntrada, response: { 200: CategoriaSaida } } },
    async (req) => definirGruposDaCategoria(app.pool, lojaDoEscopo(req), req.params.id, req.body.grupos),
  )

  app.post(
    '/itens',
    { ...editar, schema: { body: ItemCriar, response: { 201: ItemMutacaoSaida } } },
    async (req, reply) => reply.status(201).send(await criarItem(app.pool, lojaDoEscopo(req), req.body)),
  )
  app.patch(
    '/itens/:id',
    { ...editar, schema: { params: ParamId, body: ItemAtualizar, response: { 200: ItemMutacaoSaida } } },
    async (req) => atualizarItem(app.pool, lojaDoEscopo(req), req.params.id, req.body),
  )
  // Copia itens (com os grupos de opcoes) para OUTRA loja da mesma conta. Origem = loja ativa.
  app.post(
    '/itens/copiar',
    { ...editar, schema: { body: CopiarItensEntrada, response: { 200: CopiarItensSaida } } },
    async (req) =>
      copiarItensParaLoja(app.pool, req.escopo!, lojaDoEscopo(req), req.body.loja_destino_id, req.body.item_ids),
  )
  // Traz o cardápio inteiro de outra loja da conta. Destino = loja ativa.
  app.post(
    '/trazer',
    { ...editar, schema: { body: TrazerDeLojaEntrada, response: { 200: TrazerDeLojaSaida } } },
    async (req) => trazerCardapioDeLoja(app.pool, req.escopo!, lojaDoEscopo(req), req.body.loja_origem_id),
  )
  app.put(
    '/itens/:id/grupos',
    { ...editar, schema: { params: ParamId, body: ItemGruposEntrada, response: { 200: ItemSaida } } },
    async (req) => definirExcecoesDoItem(app.pool, lojaDoEscopo(req), req.params.id, req.body.excecoes),
  )
}
