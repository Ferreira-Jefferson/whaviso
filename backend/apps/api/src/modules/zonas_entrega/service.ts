// Regras de zonas de entrega. Sem Fastify aqui: recebe pool e dados ja validados na borda.
// Erros de dominio via shared/http_errors. Nenhum dado pessoal vai a log nem a evento.
import { comTransacao, type Executor, type Pool } from '@whaviso/shared/db'
import { ZonaAreaPoligono, ZonaAreaRaio, type EscopoLoja } from '@whaviso/shared/contracts'
import { conflito, naoEncontrado, regraNegocio } from '../../shared/http_errors'
import type { ClienteMapas } from '@whaviso/shared/clientes'
import { nomeComparavel, prepararTrazerDeLoja } from '../../shared/tenant'
import { escolherZona, modoCobrancaDaLoja } from '../../shared/area_entrega/casamento'
import { coordenadaDaZona, type EnderecoGeo } from '../../shared/area_entrega/coordenadas'
import { normalizarBairro } from './geo'
import * as repo from './repo'
import type {
  ResolverZonaDto,
  ResolverZonaEntradaDto,
  ZonaAreaPoligonoDto,
  ZonaAreaRaioDto,
  ZonaCobrancaDto,
  ZonaDto,
  ZonaLote,
  ZonaNova,
  ZonaPatch,
} from './schemas'

export interface Ator {
  lojaId: string
  userId: string
}

type AreaZona = ZonaAreaPoligonoDto | ZonaAreaRaioDto

// jsonb sempre lido via schema (SEC-081); dado fora do contrato vira null, nunca vaza cru.
function lerArea(tipo: repo.ZonaLinha['tipo'], area: unknown): AreaZona | null {
  if (area === null || area === undefined) return null
  const schema = tipo === 'poligono' ? ZonaAreaPoligono : tipo === 'raio' ? ZonaAreaRaio : null
  if (!schema) return null
  const r = schema.safeParse(area)
  return r.success ? (r.data as AreaZona) : null
}

export function paraSaida(z: repo.ZonaLinha): ZonaDto {
  return {
    id: z.id,
    nome: z.nome,
    tipo: z.tipo,
    bairro: z.bairro,
    area: lerArea(z.tipo, z.area),
    taxa_cliente_centavos: z.taxa_cliente_centavos,
    valor_motoboy_centavos: z.valor_motoboy_centavos,
    pedido_minimo_centavos: z.pedido_minimo_centavos,
    frete_gratis_acima_centavos: z.frete_gratis_acima_centavos,
    ativo: z.ativo,
    pedidos_em_aberto: z.pedidos_em_aberto,
    criado_em: z.criado_em,
    atualizado_em: z.atualizado_em,
  }
}

export async function listar(pool: Pool, a: Ator, incluirInativas: boolean) {
  const linhas = await repo.listar(pool, a.lojaId, incluirInativas)
  return { itens: linhas.map(paraSaida) }
}

export async function obter(pool: Pool, a: Ator, id: string): Promise<ZonaDto> {
  const z = await repo.buscar(pool, a.lojaId, id)
  if (!z) throw naoEncontrado('Zona não encontrada')
  return paraSaida(z)
}

/** 409 se algum bairro (normalizado) ja esta em zona ativa da loja, exceto `ignorarId`. */
async function exigirBairrosLivres(tx: Executor, lojaId: string, bairros: string[], ignorarId?: string) {
  const vistos = new Set<string>()
  for (const b of bairros) {
    const chave = normalizarBairro(b)
    if (vistos.has(chave)) throw conflito('bairro_duplicado', 'Bairro repetido na lista')
    vistos.add(chave)
  }
  const existentes = await repo.bairrosAtivos(tx, lojaId)
  for (const e of existentes) {
    if (e.id !== ignorarId && vistos.has(normalizarBairro(e.bairro))) {
      throw conflito('bairro_duplicado', 'Já existe zona ativa para este bairro')
    }
  }
}

const minimoFrete = (e: {
  pedido_minimo_centavos?: number | null | undefined
  frete_gratis_acima_centavos?: number | null | undefined
}) => ({
  pedido_minimo_centavos: e.pedido_minimo_centavos ?? null,
  frete_gratis_acima_centavos: e.frete_gratis_acima_centavos ?? null,
})

function paraNova(e: ZonaNova): repo.NovaZona {
  const base = {
    nome: e.nome,
    taxa_cliente_centavos: e.taxa_cliente_centavos,
    valor_motoboy_centavos: e.valor_motoboy_centavos,
    ...minimoFrete(e),
  }
  if (e.tipo === 'bairro') return { ...base, tipo: 'bairro', bairro: e.bairro, area: null }
  if (e.tipo === 'poligono') return { ...base, tipo: 'poligono', bairro: null, area: e.area }
  return { ...base, tipo: 'raio', bairro: null, area: { centro: e.centro, metros: e.metros } }
}

export async function criar(pool: Pool, a: Ator, e: ZonaNova): Promise<ZonaDto> {
  const id = await comTransacao(pool, async (tx) => {
    await repo.travarLoja(tx, a.lojaId)
    if (e.tipo === 'bairro') await exigirBairrosLivres(tx, a.lojaId, [e.bairro])
    const novo = await repo.inserir(tx, a.lojaId, paraNova(e))
    await repo.guardarValorMotoboyPadrao(tx, a.lojaId, e.valor_motoboy_centavos)
    await repo.registrarEvento(tx, {
      lojaId: a.lojaId,
      tipo: 'zona.criada',
      zonaId: novo,
      detalhes: { user_id: a.userId, tipo: e.tipo },
    })
    return novo
  })
  return obter(pool, a, id)
}

/** Importacao rapida de bairros: transacional, rejeita o lote inteiro se houver duplicata. */
export async function criarLote(pool: Pool, a: Ator, l: ZonaLote) {
  const ids = await comTransacao(pool, async (tx) => {
    await repo.travarLoja(tx, a.lojaId)
    await exigirBairrosLivres(tx, a.lojaId, l.bairros)
    await repo.guardarValorMotoboyPadrao(tx, a.lojaId, l.valor_motoboy_centavos)
    const criados: string[] = []
    for (const bairro of l.bairros) {
      const id = await repo.inserir(tx, a.lojaId, {
        nome: bairro,
        tipo: 'bairro',
        bairro,
        area: null,
        taxa_cliente_centavos: l.taxa_cliente_centavos,
        valor_motoboy_centavos: l.valor_motoboy_centavos,
        ...minimoFrete(l),
      })
      await repo.registrarEvento(tx, {
        lojaId: a.lojaId,
        tipo: 'zona.criada',
        zonaId: id,
        detalhes: { user_id: a.userId, tipo: 'bairro', lote: true },
      })
      criados.push(id)
    }
    return criados
  })
  const todas = await repo.listar(pool, a.lojaId, false)
  const conjunto = new Set(ids)
  return { itens: todas.filter((z) => conjunto.has(z.id)).map(paraSaida) }
}

/** Zona de bairro repete pelo bairro; raio e polígono, pelo nome. */
const chaveDaZona = (z: Pick<repo.ZonaLinha, 'tipo' | 'bairro' | 'nome'>): string =>
  z.tipo === 'bairro' && z.bairro ? `bairro:${normalizarBairro(z.bairro)}` : `${z.tipo}:${nomeComparavel(z.nome)}`

/**
 * Traz de outra loja da conta as zonas ativas, com os mesmos preços. Zona que a loja ativa já tem fica
 * com o preço que está. É cópia: mudar ou desativar numa loja não mexe na outra. Loja ainda sem zona
 * ativa também recebe o modo de cobrança (bairro ou distância) e o valor padrão do motoboy.
 */
export async function trazerDeLoja(pool: Pool, escopo: EscopoLoja, a: Ator, origem: string) {
  return comTransacao(pool, async (tx) => {
    await prepararTrazerDeLoja(tx, escopo, origem, a.lojaId, 'zonas_entrega:ver')
    await repo.travarLoja(tx, a.lojaId)
    const daOrigem = await repo.listarAtivas(tx, origem)
    // A desativada também conta como "já existe": trazer não desfaz uma decisão desta loja.
    const daqui = await repo.listar(tx, a.lojaId, true)
    const semZonaAtiva = !daqui.some((z) => z.ativo)
    const vistas = new Set(daqui.map(chaveDaZona))
    let copiados = 0
    for (const z of daOrigem) {
      const chave = chaveDaZona(z)
      if (vistas.has(chave)) continue
      vistas.add(chave)
      const id = await repo.inserir(tx, a.lojaId, z)
      await repo.registrarEvento(tx, {
        lojaId: a.lojaId,
        tipo: 'zona.criada',
        zonaId: id,
        detalhes: { user_id: a.userId, tipo: z.tipo, origem_loja_id: origem },
      })
      copiados++
    }
    if (semZonaAtiva && copiados > 0) {
      await repo.definirModoCobranca(tx, a.lojaId, await modoCobrancaDaLoja(tx, origem))
      await repo.guardarValorMotoboyPadrao(tx, a.lojaId, (await repo.lerValorMotoboyPadrao(tx, origem)) ?? undefined)
    }
    return { copiados, ignorados: daOrigem.length - copiados }
  })
}

export async function atualizar(pool: Pool, a: Ator, id: string, p: ZonaPatch): Promise<ZonaDto> {
  await comTransacao(pool, async (tx) => {
    await repo.travarLoja(tx, a.lojaId)
    const z = await repo.buscar(tx, a.lojaId, id)
    if (!z) throw naoEncontrado('Zona não encontrada')
    if (p.bairro !== undefined && z.tipo !== 'bairro') {
      throw regraNegocio('campo_incompativel_com_tipo', 'Bairro só vale para zona do tipo bairro')
    }
    if (p.area !== undefined) {
      const ehPoligono = 'type' in p.area
      const compativel = z.tipo === 'poligono' ? ehPoligono : z.tipo === 'raio' ? !ehPoligono : false
      if (!compativel) {
        throw regraNegocio('campo_incompativel_com_tipo', 'Área incompatível com o tipo da zona')
      }
    }
    if (p.bairro !== undefined && z.ativo) await exigirBairrosLivres(tx, a.lojaId, [p.bairro], id)
    const afetou = await repo.atualizar(tx, a.lojaId, id, p)
    if (!afetou) throw naoEncontrado('Zona não encontrada')
    const campos = Object.keys(p).filter((k) => p[k as keyof ZonaPatch] !== undefined)
    await repo.guardarValorMotoboyPadrao(tx, a.lojaId, p.valor_motoboy_centavos)
    await repo.registrarEvento(tx, {
      lojaId: a.lojaId,
      tipo: 'zona.atualizada',
      zonaId: id,
      detalhes: { user_id: a.userId, campos },
    })
  })
  return obter(pool, a, id)
}

/** Ativar/desativar. Desativar nao bloqueia por pedidos em aberto: devolve o aviso no DTO. */
export async function alterarAtivo(pool: Pool, a: Ator, id: string, ativar: boolean): Promise<ZonaDto> {
  await comTransacao(pool, async (tx) => {
    await repo.travarLoja(tx, a.lojaId)
    const z = await repo.buscar(tx, a.lojaId, id)
    if (!z) throw naoEncontrado('Zona não encontrada')
    if (z.ativo === ativar) {
      throw conflito(ativar ? 'zona_ja_ativa' : 'zona_ja_inativa', ativar ? 'Zona já está ativa' : 'Zona já está inativa')
    }
    if (ativar && z.tipo === 'bairro' && z.bairro) await exigirBairrosLivres(tx, a.lojaId, [z.bairro], id)
    await repo.definirAtivo(tx, a.lojaId, id, ativar)
    await repo.registrarEvento(tx, {
      lojaId: a.lojaId,
      tipo: ativar ? 'zona.ativada' : 'zona.desativada',
      zonaId: id,
      detalhes: { user_id: a.userId },
    })
  })
  return obter(pool, a, id)
}

/** Como a loja cobra a entrega: pelo bairro (padrão) ou pela distância (raio e polígono). */
export async function lerCobranca(pool: Pool, a: Ator): Promise<ZonaCobrancaDto> {
  return {
    modo: await modoCobrancaDaLoja(pool, a.lojaId),
    valor_motoboy_padrao_centavos: await repo.lerValorMotoboyPadrao(pool, a.lojaId),
  }
}

export async function definirCobranca(pool: Pool, a: Ator, modo: ZonaCobrancaDto['modo']): Promise<ZonaCobrancaDto> {
  await repo.definirModoCobranca(pool, a.lojaId, modo)
  return { modo, valor_motoboy_padrao_centavos: await repo.lerValorMotoboyPadrao(pool, a.lojaId) }
}

/**
 * Resolve o endereco para uma zona ativa. A loja escolhe a precedencia (`lojas.zona_cobranca`).
 * Pelo bairro (padrao): (1) bairro exato, (2) poligono, (3) raio. Pela distancia: (1) poligono,
 * (2) raio, (3) bairro. Entre iguais, menor taxa do cliente e depois a mais antiga.
 * Sem zona: `fora_da_area` (nunca erro).
 */
export async function resolver(
  pool: Pool,
  a: Ator,
  e: ResolverZonaEntradaDto,
  mapas: ClienteMapas,
): Promise<ResolverZonaDto> {
  const ativas = await repo.listarAtivas(pool, a.lojaId) // ja vem da mais antiga para a mais nova
  let local: EnderecoGeo = { bairro: e.bairro ?? null, lat: e.lat ?? null, lng: e.lng ?? null }
  if (e.endereco_id) {
    const salvo = await repo.enderecoParaResolver(pool, a.lojaId, e.endereco_id)
    if (!salvo) throw naoEncontrado('Endereço não encontrado')
    local = salvo
  } else if (e.endereco) {
    local = { ...e.endereco, lat: e.lat ?? null, lng: e.lng ?? null }
  }
  // Sem lat/lng, o servidor acha o ponto do endereco quando a loja tem zona por raio ou poligono.
  const c = await coordenadaDaZona(pool, mapas, a.lojaId, local, e.endereco_id)
  const modo = await modoCobrancaDaLoja(pool, a.lojaId)
  const z = escolherZona(ativas, { bairro: local.bairro ?? null, lat: c.lat, lng: c.lng }, modo)
  if (!z) return c.semCoordenada ? { fora_da_area: true, sem_coordenada: true } : { fora_da_area: true }
  return {
    fora_da_area: false,
    zona_id: z.id,
    nome: z.nome,
    taxa_cliente_centavos: z.taxa_cliente_centavos,
    valor_motoboy_centavos: z.valor_motoboy_centavos,
    pedido_minimo_centavos: z.pedido_minimo_centavos,
    frete_gratis_acima_centavos: z.frete_gratis_acima_centavos,
  }
}
