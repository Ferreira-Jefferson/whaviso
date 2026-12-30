// Orquestra o dreno: recupera orfaos, reivindica um lote e processa cada envio (resolve
// credencial e destino, guarda a janela de 24h, despacha e grava o desfecho). Decide retry
// lendo o erro tipado do ClienteWhats (`retentavel`/`tipo`), nunca o texto da Meta.
import { z } from 'zod'
import { MensagemProposta } from '@whaviso/shared/contracts'
import {
  JanelaExpirada,
  Permanente,
  proximoRetry,
  type ErroProvedor,
} from '@whaviso/shared/clientes'
import { resolverDestino, resolverNumero } from './credencial'
import { despachar, type TemplateResolvido } from './despacho'
import * as repo from './repo'
import { lerPedidosDaCorrida, variaveisDaCorrida } from './corrida'
import { CONFIG_PADRAO, type ConfigDreno, type DepsDreno, type ResumoDreno } from './tipos'

const JANELA_MS = 24 * 60 * 60 * 1000
const Variaveis = z.array(z.string())

type Desfecho = 'enviado' | 'reagendado' | 'falhou' | 'cancelado'

/** Codigo curto e estavel para a coluna `erro` (sem telefone, sem corpo, sem token). */
function codigoErro(e: ErroProvedor): string {
  return `${e.tipo}:${e.codigo}`
}

/** Resolve o template ativo da chave e mapeia as variaveis para parametros em ordem. */
async function resolverTemplate(
  deps: DepsDreno,
  lojaId: string,
  chave: string,
  variaveis: Record<string, string> | undefined,
): Promise<TemplateResolvido | null> {
  const linha = await repo.lerTemplateAtivo(deps.pool, lojaId, chave)
  if (!linha) return null
  const nomes = Variaveis.safeParse(linha.variaveis)
  const ordem = nomes.success ? nomes.data : []
  const parametros = ordem.map((nome) => variaveis?.[nome] ?? '')
  return { nomeMeta: linha.nome_meta, idioma: linha.idioma, parametros }
}

/** Processa um envio ja reivindicado (status `processando`) e grava o desfecho terminal. */
async function processarEnvio(
  deps: DepsDreno,
  cfg: ConfigDreno,
  envio: repo.EnvioReivindicado,
): Promise<Desfecho> {
  const { pool } = deps

  // Idempotencia parcial: uma tentativa anterior ja obteve wamid mas a gravacao do desfecho
  // falhou. Nesse caso nao reenvia, so completa a gravacao.
  //
  // ENTREGA AT-LEAST-ONCE (trade-off explicito): este guard so cobre a janela em que o wamid
  // chegou a ser gravado. Se o processo morre ENTRE o 200 da Meta (despachar, abaixo) e o
  // commit de marcarEnviado, o wamid se perde; recuperarOrfaos devolve a linha a 'agendado' e
  // ela e reenviada, o que PODE duplicar a mensagem ao cliente numa janela estreita. A Cloud
  // API nao tem idempotency key nativa, entao nao da p/ deduplicar no envio. Mitigacao: todo
  // envio leva biz_opaque_callback_data = envio.id (ver despachar/corpos), devolvido pela Meta
  // no webhook de status; isso deixa o rastro para uma reconciliacao futura casar wamid<->envio
  // e detectar a duplicata. A reconciliacao em si esta fora de escopo aqui.
  if (envio.wamid) {
    await repo.marcarEnviado(pool, envio.id, envio.wamid)
    return 'enviado'
  }

  // Campanha ja na fila nao sai para quem recusou depois. So campanha: aviso de pedido e resposta
  // de atendimento nunca passam por aqui.
  if (
    envio.dedupe_chave?.startsWith('campanha:') &&
    envio.cliente_id &&
    (await repo.recusouCampanhas(pool, envio.loja_id, envio.cliente_id))
  ) {
    await repo.marcarCancelado(pool, envio.id, 'cliente_recusou')
    return 'cancelado'
  }

  const tentativa = envio.tentativas + 1
  const falhar = async (e: ErroProvedor): Promise<Desfecho> => {
    const decisao = proximoRetry(
      { ...cfg.retry, maxTentativas: cfg.maxTentativas },
      e,
      tentativa,
      deps.aleatorio,
    )
    if (decisao.tentar) {
      await repo.reagendar(pool, envio.id, tentativa, decisao.atrasoMs, codigoErro(e))
      return 'reagendado'
    }
    await repo.marcarFalhou(pool, envio.id, tentativa, codigoErro(e))
    return 'falhou'
  }

  const msg = MensagemProposta.safeParse(envio.payload)
  if (!msg.success) {
    return falhar(new Permanente('payload inválido', { codigo: 'payload_invalido' }))
  }

  // Credencial do numero remetente (SEC-001/002: o item sai pelo numero da propria linha).
  const linhaNumero = await repo.lerNumero(pool, envio.numero_whatsapp_id)
  if (!linhaNumero) {
    return falhar(new Permanente('número ausente', { codigo: 'credencial_invalida' }))
  }
  const numero = resolverNumero(linhaNumero, deps.cifra)
  if (!numero) {
    await repo.pausarNumero(pool, envio.numero_whatsapp_id)
    return falhar(new Permanente('sem token', { codigo: 'credencial_invalida' }))
  }

  // Destino: telefone do cliente (ou do motoboy, na corrida), decifrado so aqui.
  if (!envio.cliente_id && !envio.motoboy_id) return falhar(new Permanente('sem destino', { codigo: 'sem_destino' }))
  const cifrado = envio.cliente_id
    ? await repo.lerTelefoneCliente(pool, envio.cliente_id)
    : await repo.lerTelefoneMotoboy(pool, envio.motoboy_id!)
  const para = resolverDestino(cifrado, deps.cifra)
  if (!para) return falhar(new Permanente('sem destino', { codigo: 'sem_destino' }))

  // Guarda da janela de 24h: fora dela, so template. O que decide e o TIPO do payload (o que de
  // fato sai), nao o template_chave: se a chave vier setada mas o payload for texto/interativo,
  // nenhum template e resolvido e a mensagem sai como texto, entao a janela tem que valer.
  const ehTemplate = msg.data.tipo === 'template'
  if (!ehTemplate) {
    const ultima = envio.conversa_id ? await repo.lerUltimaEntrada(pool, envio.conversa_id) : null
    if (!ultima || Date.now() - ultima.getTime() > JANELA_MS) {
      return falhar(new JanelaExpirada(undefined, { codigo: 'fora_da_janela' }))
    }
  }

  // Template: resolve nome aprovado + parametros em ordem.
  let template: TemplateResolvido | undefined
  if (msg.data.tipo === 'template') {
    const chave = envio.template_chave ?? msg.data.template
    let variaveis = msg.data.variaveis
    // A corrida do motoboy sai sem variáveis na fila: o texto é montado aqui, com os pedidos de agora.
    if (chave === 'corrida.motoboy' && envio.motoboy_id) {
      const pedidos = await lerPedidosDaCorrida(pool, envio.id)
      if (pedidos.length === 0) return falhar(new Permanente('corrida sem pedidos', { codigo: 'corrida_vazia' }))
      variaveis = variaveisDaCorrida(pedidos)
    }
    const resolvido = await resolverTemplate(deps, envio.loja_id, chave, variaveis)
    if (!resolvido) {
      return falhar(new Permanente('template indisponível', { codigo: 'template_indisponivel' }))
    }
    template = resolvido
  }

  // `rastreio` = id do envio: vai como biz_opaque_callback_data e volta no webhook de status,
  // dando o rastro para reconciliar entrega/leitura (e detectar o reenvio at-least-once acima).
  const r = await despachar(deps.whats, { numero, para, mensagem: msg.data, template, rastreio: envio.id })
  if (r.ok) {
    await repo.marcarEnviado(pool, envio.id, r.valor.wamid)
    return 'enviado'
  }
  // Token morto: pausa o numero para nao martelar a Meta (os demais numeros seguem).
  if (r.erro.codigo === 'credencial_invalida') await repo.pausarNumero(pool, envio.numero_whatsapp_id)
  return falhar(r.erro)
}

/** Um tick do dreno: recupera orfaos, reivindica um lote e processa cada envio. */
export async function drenarEnvios(deps: DepsDreno): Promise<ResumoDreno> {
  const cfg: ConfigDreno = { ...CONFIG_PADRAO, ...deps.config }
  const resumo: ResumoDreno = { orfaos: 0, reivindicados: 0, enviados: 0, reagendados: 0, falhas: 0, cancelados: 0 }

  resumo.orfaos = await repo.recuperarOrfaos(deps.pool, cfg.orfaoAposMs)
  const lote = await repo.reivindicar(deps.pool, cfg.tamanhoLote)
  resumo.reivindicados = lote.length

  for (const envio of lote) {
    try {
      const desfecho = await processarEnvio(deps, cfg, envio)
      if (desfecho === 'enviado') resumo.enviados += 1
      else if (desfecho === 'reagendado') resumo.reagendados += 1
      else if (desfecho === 'cancelado') resumo.cancelados += 1
      else resumo.falhas += 1
    } catch (erro) {
      // Erro inesperado no processamento (ex.: cifra/banco corrompidos). Aplica o MESMO teto de
      // tentativas do caminho normal, senao um item veneno reagendaria em loop infinito.
      // So id e mensagem no log; o payload/credencial nunca entram.
      resumo.falhas += 1
      deps.logger.error({ err: erro, envio_id: envio.id }, 'falha ao processar envio')
      const tentativa = envio.tentativas + 1
      const desfecho =
        tentativa >= cfg.maxTentativas
          ? repo.marcarFalhou(deps.pool, envio.id, tentativa, 'Interno:processamento')
          : repo.reagendar(deps.pool, envio.id, tentativa, cfg.retry.baseMs, 'Interno:processamento')
      await desfecho.catch(() => undefined)
    }
  }

  return resumo
}
