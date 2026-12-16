// Regra do modulo campanhas. Sem acesso HTTP aqui; erros de dominio via shared/http_errors.
// Nenhum dado pessoal vai a log: o telefone/hash nem e lido aqui (o enfileirar monta o envio em SQL).
// Compliance (SEC-110/111): campanha nunca cruza loja (loja_id do escopo em tudo), exclui opt-out e
// so dispara por TEMPLATE aprovado pela Meta (caminho sancionado fora da janela de 24h).
import type { Pool } from '@whaviso/shared/db'
import { transacao } from '@whaviso/shared/db'
import { naoEncontrado, regraNegocio } from '../../shared/http_errors'
import * as repo from './repo'
import { CampanhaSegmento, type CampanhaNova } from './schemas'

export interface Ator {
  lojaId: string
  userId: string
}

/** "camp.promo_dia" vira "Camp promo dia": nome legivel quando o template nao traz um. */
function nomeLegivel(chave: string): string {
  const t = chave.replace(/[._-]+/g, ' ').trim()
  return t.charAt(0).toUpperCase() + t.slice(1)
}

/** Le o segmento do filtro jsonb como enum fechado (a view so grava segmentos validos). */
function segmentoDe(l: repo.CampanhaLinha): CampanhaSegmento | null {
  const r = CampanhaSegmento.safeParse(l.filtro.segmento)
  return r.success ? r.data : null
}

function paraItem(l: repo.CampanhaLinha) {
  const segmento = segmentoDe(l)
  return {
    id: l.id,
    nome: l.nome,
    template_chave: l.template_chave,
    numero_whatsapp_id: l.numero_whatsapp_id,
    filtro: {
      ...(segmento ? { segmento } : {}),
      ...(l.filtro.dias_sem_comprar ? { dias_sem_comprar: l.filtro.dias_sem_comprar } : {}),
    },
    status: l.status,
    total_destinatarios: l.total_destinatarios,
    enfileirado_em: l.enfileirado_em,
    criado_em: l.criado_em,
  }
}

export function criarServicoCampanhas(pool: Pool) {
  return {
    /** Templates que a dona escolhe pelo nome (sem digitar codigo). A Meta e quem aprova o texto. */
    async templates(a: Ator) {
      const linhas = await repo.templatesEscolha(pool, a.lojaId)
      return {
        itens: linhas.map((t) => ({
          chave: t.chave,
          nome: nomeLegivel(t.chave),
          texto: t.texto,
          variaveis: t.variaveis,
          aprovado: t.aprovado,
        })),
      }
    },

    /**
     * Cria uma campanha em rascunho. O rascunho nao exige template nem numero: a dona salva e volta
     * depois. O template e revalidado no disparo; o numero, se vier, precisa ser da loja e conectado.
     */
    async criar(a: Ator, d: CampanhaNova) {
      // O numero e opcional no rascunho; se veio, precisa ser da loja e estar conectado.
      if (d.numero_whatsapp_id && !(await repo.numeroConectado(pool, a.lojaId, d.numero_whatsapp_id))) {
        throw regraNegocio('numero_indisponivel', 'Número de WhatsApp inválido ou não conectado')
      }
      const l = await repo.criar(pool, {
        lojaId: a.lojaId,
        nome: d.nome,
        templateChave: d.template_chave ?? null,
        numeroId: d.numero_whatsapp_id ?? null,
        segmento: d.filtro.segmento ?? null,
        diasSemComprar: d.filtro.dias_sem_comprar ?? null,
        variaveis: d.variaveis,
        userId: a.userId,
      })
      await repo.registrarEvento(pool, {
        lojaId: a.lojaId, tipo: 'campanha.criada', campanhaId: l.id, userId: a.userId,
      })
      return paraItem(l)
    },

    async listar(a: Ator) {
      const linhas = await repo.listar(pool, a.lojaId)
      return { itens: linhas.map(paraItem) }
    },

    async detalhe(a: Ator, id: string) {
      const l = await repo.obter(pool, a.lojaId, id)
      if (!l) throw naoEncontrado('Campanha não encontrada')
      const entrega = await repo.entregaResumo(pool, a.lojaId, id)
      return { ...paraItem(l), variaveis: l.variaveis, entrega }
    },

    /** Estimativa do publico-alvo (quantos recebem, ja excluido o opt-out) antes de disparar. */
    async destinatarios(a: Ator, id: string) {
      const l = await repo.obter(pool, a.lojaId, id)
      if (!l) throw naoEncontrado('Campanha não encontrada')
      const segmento = segmentoDe(l)
      const dias = l.filtro.dias_sem_comprar ?? null
      const filtro = { segmento, diasSemComprar: dias }
      const total = await repo.contarDestinatarios(pool, a.lojaId, filtro)
      const sem_consentimento = await repo.contarSemConsentimento(pool, a.lojaId, filtro)
      return { total, sem_consentimento, segmento, dias_sem_comprar: dias }
    },

    /**
     * Dispara: valida template aprovado + variaveis completas + numero conectado, enfileira a outbox
     * e marca a campanha. Idempotente: so dispara campanha em `rascunho`. Tudo numa transacao.
     */
    async disparar(a: Ator, id: string, numeroEscolhido?: string, templateEscolhido?: string) {
      return transacao(pool, async (tx) => {
        const l = await repo.travar(tx, a.lojaId, id)
        if (!l) throw naoEncontrado('Campanha não encontrada')
        if (l.status !== 'rascunho') {
          throw regraNegocio('campanha_nao_disparavel', 'A campanha já foi disparada ou cancelada')
        }
        // SEC-111: so sai por template APROVADO pela Meta e ativo (o unico caminho fora da janela).
        const templateChave = l.template_chave ?? templateEscolhido ?? null
        if (!templateChave) {
          throw regraNegocio('template_obrigatorio', 'Escolha o template da mensagem antes de disparar')
        }
        const template = await repo.templateAtivo(tx, a.lojaId, templateChave)
        if (!template) {
          throw regraNegocio('template_indisponivel', 'Template inexistente ou inativo para a loja')
        }
        if (template.status_meta !== 'aprovado') {
          throw regraNegocio('template_nao_aprovado', 'O template ainda não foi aprovado pela Meta')
        }
        // Todas as variaveis declaradas no template precisam ter valor fixo na campanha.
        const faltando = template.variaveis.filter((nome) => !(nome in l.variaveis))
        if (faltando.length > 0) {
          throw regraNegocio('variaveis_incompletas', 'Preencha todas as variáveis do template')
        }
        // SEC-110: numero da propria loja e conectado (revalida no disparo).
        const numeroId = l.numero_whatsapp_id ?? numeroEscolhido ?? null
        if (!numeroId) {
          throw regraNegocio('numero_obrigatorio', 'Escolha o número de origem antes de disparar')
        }
        if (!(await repo.numeroConectado(tx, a.lojaId, numeroId))) {
          throw regraNegocio('numero_indisponivel', 'Número de WhatsApp não conectado')
        }
        const { enfileirados, suprimidos } = await repo.enfileirar(tx, {
          campanhaId: l.id,
          lojaId: a.lojaId,
          numeroId,
          templateChave,
          segmento: l.filtro.segmento ?? null,
          diasSemComprar: l.filtro.dias_sem_comprar ?? null,
          variaveis: l.variaveis,
        })
        // Público vazio por falta de consentimento (todos recusaram marketing): não gasta o rascunho.
        // Cliente barrado só pelo limite de frequência continua "suprimido, não falha". O throw
        // desfaz a transação e a campanha segue em rascunho.
        if (enfileirados === 0 && suprimidos === 0) {
          throw regraNegocio(
            'publico_vazio',
            'Ninguém recebe esta campanha: os clientes do filtro pediram para não receber mensagens. Mude o filtro ou deixe como rascunho.',
          )
        }
        await repo.marcarEnfileirada(tx, a.lojaId, l.id, enfileirados, numeroId, templateChave)
        await repo.registrarEvento(tx, {
          lojaId: a.lojaId, tipo: 'campanha.disparada', campanhaId: l.id, userId: a.userId,
          detalhes: { total: enfileirados, suprimidos_frequencia: suprimidos },
        })
        return { id: l.id, status: 'enfileirada' as const, total_destinatarios: enfileirados, enfileirados }
      })
    },

    /** Cancela: aborta os envios ainda nao enviados (na outbox) e marca a campanha. */
    async cancelar(a: Ator, id: string) {
      return transacao(pool, async (tx) => {
        const l = await repo.travar(tx, a.lojaId, id)
        if (!l) throw naoEncontrado('Campanha não encontrada')
        if (l.status === 'cancelada') {
          throw regraNegocio('campanha_ja_cancelada', 'A campanha já está cancelada')
        }
        const cancelados = await repo.cancelar(tx, a.lojaId, l.id)
        await repo.registrarEvento(tx, {
          lojaId: a.lojaId, tipo: 'campanha.cancelada', campanhaId: l.id, userId: a.userId,
          detalhes: { cancelados },
        })
        return { id: l.id, status: 'cancelada' as const, cancelados }
      })
    },
  }
}

export type ServicoCampanhas = ReturnType<typeof criarServicoCampanhas>
