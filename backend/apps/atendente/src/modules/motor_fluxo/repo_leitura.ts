// Leitura do motor: SO via @whaviso/shared/db (sql parametrizado, SEC-080). Todas as leituras
// filtram pela loja_id da conversa (SEC-001/002). Nunca projeta telefone/conteudo em log.
import { MAX_DIAS_ENCOMENDA } from '@whaviso/shared/encomenda'
import { consultar, consultarUm, sql, sqlBruto, type Executor } from '@whaviso/shared/db'
import type { TipoChavePix } from '@whaviso/shared/contracts'
import {
  momentoSp,
  type Agendamento,
  type DadosDisponibilidade,
  type Excecao,
  type FaixaHorario,
} from '@whaviso/shared/disponibilidade'
import type { ConfigEncomenda } from './tipos'

/** Reivindica a proxima mensagem de ENTRADA nao processada (claim do inbound, FOR UPDATE SKIP LOCKED). */
export interface MensagemClaim {
  id: string
  conversa_id: string
  loja_id: string
  tipo: string
  conteudo: string | null
}
export async function claimMensagem(
  tx: Executor,
  conversaId?: string,
  /** Conversas que acabaram de falhar: ficam para a próxima passada, sem segurar as outras. */
  pular: readonly string[] = [],
): Promise<MensagemClaim | null> {
  const filtro = conversaId ?? null
  return consultarUm<MensagemClaim>(
    tx,
    sql`select id, conversa_id, loja_id, tipo, conteudo
          from public.mensagens
         where direcao = 'entrada' and processada_em is null
           and (${filtro}::uuid is null or conversa_id = ${filtro})
           and not (conversa_id = any(${[...pular]}::uuid[]))
         order by criado_em
         for update skip locked
         limit 1`,
  )
}

/** Trava a conversa (serializa o turno por conversa) e devolve o que o motor precisa dela. */
export interface ConversaCtx {
  id: string
  loja_id: string
  numero_whatsapp_id: string
  cliente_id: string
  status: 'ia' | 'humano' | 'encerrada'
  contexto: unknown
}
export async function lockConversa(tx: Executor, conversaId: string): Promise<ConversaCtx | null> {
  return consultarUm<ConversaCtx>(
    tx,
    sql`select id, loja_id, numero_whatsapp_id, cliente_id, status, contexto
          from public.conversas where id = ${conversaId} for update`,
  )
}

export interface LojaRow {
  id: string
  nome: string
  /** Pausa operacional (G7): liga/desliga. `pausada_ate` limita a pausa no tempo (null = indefinida). */
  pausada: boolean
  pausada_ate: Date | null
  /** Controle do dono (ativo) e da plataforma (suspensa, migration 0035). */
  ativo: boolean
  suspensa: boolean
}
export async function lerLoja(tx: Executor, lojaId: string): Promise<LojaRow | null> {
  return consultarUm<LojaRow>(
    tx,
    sql`select id, nome, ativo, suspensa, pausada, pausada_ate from public.lojas where id = ${lojaId}`,
  )
}

// time -> "HH:mm" (fragmento fixo de codigo; nome de coluna, nunca entrada do cliente).
const HM = (col: string) => sqlBruto(`to_char(${col}, 'HH24:MI')`)

/**
 * Disponibilidade da loja (fonte unica, regras-negocio/05) para o motor derivar o modo do atendente:
 * faixas de atendimento ATIVAS + as excecoes ativas de HOJE ate o limite da data agendavel
 * (America/Sao_Paulo). O calculo do
 * modo e puro e mora no kernel `@whaviso/shared/disponibilidade`; aqui so lemos e mapeamos.
 */
export async function lerDisponibilidade(tx: Executor, lojaId: string, agora: Date): Promise<DadosDisponibilidade> {
  const hoje = momentoSp(agora).data
  const horarios = await consultar<FaixaHorario>(
    tx,
    sql`select dia_semana, ${HM('abre')} as abre, ${HM('fecha')} as fecha
          from public.horarios_funcionamento where loja_id = ${lojaId} and ativo`,
  )
  const excecoes = await consultar<Excecao>(
    tx,
    sql`select to_char(data, 'YYYY-MM-DD') as data, fechado, ${HM('abre')} as abre, ${HM('fecha')} as fecha
          from public.excecoes_disponibilidade
         where loja_id = ${lojaId} and ativo and data between ${hoje}::date and ${hoje}::date + ${MAX_DIAS_ENCOMENDA + 1}::int`,
  )
  return { horarios, excecoes }
}

/**
 * Janela de agendamento da loja (uma linha por loja, modo desligado|faixa|24h). Sem linha =
 * agendamento desligado (so pedido ao vivo). inicio/fim nulos do banco viram '00:00' (o modo que
 * nao e `faixa` nao os usa). dias nulo vira [].
 */
export async function lerAgendamento(tx: Executor, lojaId: string): Promise<Agendamento> {
  const r = await consultarUm<{ modo: Agendamento['modo']; inicio: string | null; fim: string | null; dias: number[] | null }>(
    tx,
    sql`select modo, ${HM('inicio')} as inicio, ${HM('fim')} as fim, dias
          from public.agendamento_config where loja_id = ${lojaId}`,
  )
  if (!r) return { modo: 'desligado', dias: [], inicio: '00:00', fim: '00:00' }
  return { modo: r.modo, dias: r.dias ?? [], inicio: r.inicio ?? '00:00', fim: r.fim ?? '00:00' }
}

/** Regras de encomenda da loja. null quando não há antecedência nem sinal configurados. */
export async function lerEncomenda(tx: Executor, lojaId: string): Promise<ConfigEncomenda | null> {
  const r = await consultarUm<{ antecedencia_min_horas: number | null; sinal_percentual: number | null }>(
    tx,
    sql`select antecedencia_min_horas, sinal_percentual from public.agendamento_config where loja_id = ${lojaId}`,
  )
  if (!r) return null
  const antecedenciaHoras = r.antecedencia_min_horas && r.antecedencia_min_horas > 0 ? r.antecedencia_min_horas : null
  const sinalPercentual = r.sinal_percentual && r.sinal_percentual > 0 ? r.sinal_percentual : null
  if (antecedenciaHoras === null && sinalPercentual === null) return null
  return { antecedenciaHoras, sinalPercentual }
}

export interface ClienteRow {
  id: string
  nome: string | null
  telefone_hash: string
  suspeito: boolean
}
export async function lerCliente(tx: Executor, lojaId: string, clienteId: string): Promise<ClienteRow | null> {
  return consultarUm<ClienteRow>(
    tx,
    sql`select id, nome, telefone_hash, suspeito from public.clientes where id = ${clienteId} and loja_id = ${lojaId}`,
  )
}

/** Ultimo endereco ativo do cliente (base do "repetir ultimo"), com o bairro (gate de area). */
export async function lerUltimoEndereco(
  tx: Executor,
  lojaId: string,
  clienteId: string,
): Promise<{ id: string; bairro: string | null } | null> {
  return consultarUm<{ id: string; bairro: string | null }>(
    tx,
    sql`select id, bairro from public.enderecos
         where loja_id = ${lojaId} and cliente_id = ${clienteId} and ativo
         order by ultimo_uso_em desc nulls last, criado_em desc
         limit 1`,
  )
}

export async function lerBairroEndereco(tx: Executor, lojaId: string, enderecoId: string): Promise<string | null> {
  const linha = await consultarUm<{ bairro: string | null }>(
    tx,
    sql`select bairro from public.enderecos where id = ${enderecoId} and loja_id = ${lojaId}`,
  )
  return linha?.bairro ?? null
}

export interface ZonaRow {
  id: string
  tipo: 'bairro' | 'poligono' | 'raio'
  bairro: string | null
  area: unknown
  taxa_cliente_centavos: number
}
/** Zonas ativas da loja (bairro, polígono e raio), da mais antiga para a mais nova (base do desempate). */
export async function lerZonas(tx: Executor, lojaId: string): Promise<ZonaRow[]> {
  return consultar<ZonaRow>(
    tx,
    sql`select id, tipo::text as tipo, bairro, area, taxa_cliente_centavos from public.zonas_entrega
         where loja_id = ${lojaId} and ativo order by criado_em, id`,
  )
}

/** Como a loja cobra a entrega (escolha da loja) e a cidade da loja, base para achar o ponto de um endereço sem cidade. */
export async function lerCobrancaDaLoja(
  tx: Executor,
  lojaId: string,
): Promise<{ modo: 'bairro' | 'distancia'; cidade: string | null; uf: string | null }> {
  const l = await consultarUm<{ zona_cobranca: string; cidade: string | null; uf: string | null }>(
    tx,
    sql`select zona_cobranca, endereco->>'cidade' as cidade, endereco->>'uf' as uf from public.lojas where id = ${lojaId}`,
  )
  return { modo: l?.zona_cobranca === 'distancia' ? 'distancia' : 'bairro', cidade: l?.cidade ?? null, uf: l?.uf ?? null }
}

export interface EnderecoParaZona {
  logradouro: string
  numero: string | null
  bairro: string | null
  cidade: string | null
  uf: string | null
  cep: string | null
  lat: number | null
  lng: number | null
}
/** Endereço do cliente com o que casa a zona: bairro e ponto (lat/lng, quando já gravados). */
export async function lerEnderecoParaZona(tx: Executor, lojaId: string, enderecoId: string): Promise<EnderecoParaZona | null> {
  const l = await consultarUm<Omit<EnderecoParaZona, 'lat' | 'lng'> & { lat: string | null; lng: string | null }>(
    tx,
    sql`select logradouro, numero, bairro, cidade, uf::text as uf, cep, lat::text as lat, lng::text as lng
          from public.enderecos where id = ${enderecoId} and loja_id = ${lojaId}`,
  )
  if (!l) return null
  return { ...l, lat: l.lat === null ? null : Number(l.lat), lng: l.lng === null ? null : Number(l.lng) }
}

/** Bairros das zonas ativas da loja (area atendida), sem nulos e sem repetir. */
export async function lerZonasBairros(tx: Executor, lojaId: string): Promise<string[]> {
  const linhas = await consultar<{ bairro: string | null }>(
    tx,
    sql`select distinct bairro from public.zonas_entrega
         where loja_id = ${lojaId} and ativo and tipo = 'bairro' and bairro is not null
         order by bairro`,
  )
  return linhas.map((l) => l.bairro!).filter((b) => b.length > 0)
}

/**
 * O endereço desta loja se resolve por área (raio ou polígono), então precisa de CEP ou cidade?
 * Vale para a loja só com zona de área e também para a loja mista (bairro e raio) que escolheu
 * "Por distância": nela o bairro não decide a taxa, e o menu de bairros some.
 */
export async function lojaSoTemZonaDeArea(tx: Executor, lojaId: string): Promise<boolean> {
  const r = await consultarUm<{ area: boolean; bairro: boolean }>(
    tx,
    sql`select bool_or(z.tipo <> 'bairro') as area,
               bool_or(z.tipo = 'bairro') and l.zona_cobranca <> 'distancia' as bairro
          from public.zonas_entrega z join public.lojas l on l.id = z.loja_id
         where z.loja_id = ${lojaId} and z.ativo
         group by l.zona_cobranca`,
  )
  return r?.area === true && r.bairro !== true
}

export async function lerStatusPedido(tx: Executor, lojaId: string, pedidoId: string): Promise<string | null> {
  const linha = await consultarUm<{ status: string }>(
    tx,
    sql`select status from public.pedidos where id = ${pedidoId} and loja_id = ${lojaId}`,
  )
  return linha?.status ?? null
}

/** Total do pedido (centavos) para fixar o valor do BR Code; filtra pela loja (SEC-001/002). */
export async function lerTotalPedido(tx: Executor, lojaId: string, pedidoId: string): Promise<number | null> {
  const linha = await consultarUm<{ total_centavos: number }>(
    tx,
    sql`select total_centavos from public.pedidos where id = ${pedidoId} and loja_id = ${lojaId}`,
  )
  return linha?.total_centavos ?? null
}

/**
 * Chave Pix cifrada da loja para montar o BR Code na conversa (grant 0058, SELECT por coluna). SO
 * as colunas minimas do BR Code; `chave_hash` fica de fora. A cifra e decifrada em memoria no
 * service (nunca logada). Filtra pela loja da conversa (isolamento multi-tenant, SEC-001/002).
 */
export interface PixLoja {
  tipo: TipoChavePix
  chaveCifrada: Buffer
  titular: string
  cidade: string | null
}
export async function lerPixLoja(tx: Executor, lojaId: string): Promise<PixLoja | null> {
  const linha = await consultarUm<{ tipo: TipoChavePix; chave_cifrada: Buffer; titular: string; cidade: string | null }>(
    tx,
    sql`select tipo, chave_cifrada, titular, cidade from public.loja_pix
         where loja_id = ${lojaId} and removida_em is null`,
  )
  return linha
    ? { tipo: linha.tipo, chaveCifrada: linha.chave_cifrada, titular: linha.titular, cidade: linha.cidade }
    : null
}

/** A loja tem chave Pix ativa (cadastrada e não removida)? Decide se o atendente oferece Pix. */
export async function lojaTemPix(tx: Executor, lojaId: string): Promise<boolean> {
  const linha = await consultarUm<{ ok: boolean }>(
    tx,
    sql`select exists (select 1 from public.loja_pix where loja_id = ${lojaId} and removida_em is null) as ok`,
  )
  return linha?.ok === true
}

// --- Cardapio vivo (seis leituras simples por loja; a montagem pura fica em montar_cardapio.ts) ---
export interface RawCategoria {
  id: string
  nome: string
  ativo: boolean
  programacao: unknown
  ordem: number
}
export interface RawItem {
  id: string
  categoria_id: string
  nome: string
  preco_centavos: number
  ativo: boolean
  esgotado_ate: Date | null
  /** Dias/horários do item (null = sempre). */
  programacao?: unknown
  ordem: number
  // Contador de estoque do item (historia 03): saldo zerado tira o item da oferta.
  controla_estoque: boolean
  quantidade_disponivel: number | null
  /** Item que só sai por encomenda (itens.so_encomenda). */
  so_encomenda?: boolean
}
export interface RawGrupo {
  id: string
  nome: string
  obrigatorio: boolean
  min_escolhas: number
  max_escolhas: number | null
  aplica_a_opcao_id: string | null
  ativo: boolean
  ordem: number
}
export interface RawOpcao {
  id: string
  grupo_id: string
  nome: string
  preco_centavos: number
  ativo: boolean
  esgotado_ate: Date | null
  ordem: number
}
export interface RawVinculoCategoria {
  categoria_id: string
  grupo_id: string
  ordem: number
}
export interface RawVinculoItem {
  item_id: string
  grupo_id: string
  incluir: boolean
  ordem: number
}
export interface CardapioRaw {
  categorias: RawCategoria[]
  itens: RawItem[]
  grupos: RawGrupo[]
  opcoes: RawOpcao[]
  vinculosCategoria: RawVinculoCategoria[]
  vinculosItem: RawVinculoItem[]
}

export async function lerCardapioRaw(tx: Executor, lojaId: string): Promise<CardapioRaw> {
  // Sequencial: um PoolClient nao suporta queries concorrentes (dentro da transacao do turno).
  const categorias = await consultar<RawCategoria>(
    tx,
    sql`select id, nome, ativo, programacao, ordem from public.categorias where loja_id = ${lojaId} order by ordem`,
  )
  const itens = await consultar<RawItem>(
    tx,
    sql`select id, categoria_id, nome, preco_centavos, ativo, esgotado_ate, programacao, ordem,
               controla_estoque, quantidade_disponivel, so_encomenda
          from public.itens where loja_id = ${lojaId} order by ordem`,
  )
  const grupos = await consultar<RawGrupo>(
    tx,
    sql`select id, nome, obrigatorio, min_escolhas, max_escolhas, aplica_a_opcao_id, ativo, ordem
          from public.grupos_opcoes where loja_id = ${lojaId} order by ordem`,
  )
  const opcoes = await consultar<RawOpcao>(
    tx,
    sql`select id, grupo_id, nome, preco_centavos, ativo, esgotado_ate, ordem
          from public.opcoes where loja_id = ${lojaId} order by ordem`,
  )
  const vinculosCategoria = await consultar<RawVinculoCategoria>(
    tx,
    sql`select categoria_id, grupo_id, ordem from public.categoria_grupos where loja_id = ${lojaId}`,
  )
  const vinculosItem = await consultar<RawVinculoItem>(
    tx,
    sql`select item_id, grupo_id, incluir, ordem from public.item_grupos where loja_id = ${lojaId}`,
  )
  return { categorias, itens, grupos, opcoes, vinculosCategoria, vinculosItem }
}
