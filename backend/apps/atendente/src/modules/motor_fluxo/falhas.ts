// Mensagem de entrada que falha. Duas redes: o erro dentro do turno é desfeito no savepoint e a conversa
// vai para uma pessoa; o erro que derruba a transação inteira (inclusive no COMMIT) é contado em memória
// e, na terceira vez, o motor desiste da mensagem em uma transação nova. Nos dois casos a fila segue.
import { comTransacao, notificar, type Pool, type PoolClient } from '@whaviso/shared/db'
import type { Logger } from '@whaviso/shared/logger'
import { texto } from './acoes'
import { lerCliente, lockConversa, type MensagemClaim } from './repo_leitura'
import * as escrita from './repo_escrita'

export const MAX_TENTATIVAS = 3

/** Tentativas por mensagem neste processo. Reiniciar o serviço zera a conta, o que só adia a desistência. */
const tentativas = new Map<string, number>()

export function contarFalha(mensagemId: string): number {
  const n = (tentativas.get(mensagemId) ?? 0) + 1
  tentativas.set(mensagemId, n)
  return n
}

export function esquecerFalha(mensagemId: string): void {
  tentativas.delete(mensagemId)
}

export interface DestinoDaFalha {
  lojaId: string
  conversaId: string
  numeroId: string
  clienteId: string
  destinatarioHash: string
}

const AVISO = 'Tivemos um problema técnico ao processar seu pedido. Vou te passar para uma pessoa da loja.'

/** Passa a conversa para uma pessoa da loja e avisa o painel. */
async function entregarAPessoa(tx: PoolClient, lojaId: string, conversaId: string): Promise<void> {
  await escrita.marcarHumano(tx, conversaId)
  await notificar(tx, {
    tipo: 'conversa.handoff', loja_id: lojaId,
    payload: { conversa_id: conversaId, loja_id: lojaId, status: 'humano' },
  })
}

/** Falha no turno: avisa o cliente, passa para uma pessoa e marca a mensagem processada. */
export async function degradarFalha(tx: PoolClient, destino: DestinoDaFalha, mensagemId: string): Promise<void> {
  const { lojaId, conversaId, numeroId, clienteId, destinatarioHash } = destino
  await escrita.inserirMensagemSaida(tx, { lojaId, conversaId, tipo: 'texto', conteudo: AVISO })
  await escrita.enfileirarEnvio(tx, {
    lojaId, numeroId, clienteId, destinatarioHash, conversaId, payload: texto(AVISO), dedupeChave: `${mensagemId}:falha`,
  })
  await entregarAPessoa(tx, lojaId, conversaId)
  await escrita.marcarProcessada(tx, mensagemId)
}

async function desistir(pool: Pool, claim: MensagemClaim, avisar: boolean): Promise<void> {
  await comTransacao(pool, async (tx) => {
    const conversa = await lockConversa(tx, claim.conversa_id)
    if (conversa?.status === 'ia') {
      const cliente = avisar ? await lerCliente(tx, conversa.loja_id, conversa.cliente_id) : null
      if (cliente) {
        const destino = {
          lojaId: conversa.loja_id, conversaId: conversa.id, numeroId: conversa.numero_whatsapp_id,
          clienteId: cliente.id, destinatarioHash: cliente.telefone_hash,
        }
        return degradarFalha(tx, destino, claim.id)
      }
      await entregarAPessoa(tx, conversa.loja_id, conversa.id)
    }
    await escrita.marcarProcessada(tx, claim.id)
  })
}

/** Última saída: tira a mensagem da fila. Se nem o aviso ao cliente grava, só entrega a conversa. */
export async function desistirDaMensagem(pool: Pool, logger: Logger, claim: MensagemClaim): Promise<void> {
  try {
    await desistir(pool, claim, true)
  } catch (erro) {
    logger.error({ conversa_id: claim.conversa_id, err: erro }, 'aviso de falha não gravou: entregando a conversa sem aviso')
    await desistir(pool, claim, false)
  }
  esquecerFalha(claim.id)
}
