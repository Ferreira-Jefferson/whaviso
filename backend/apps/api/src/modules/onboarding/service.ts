// Regras do onboarding. Sem Fastify: recebe pool e a loja ja resolvida pelo escopo.
import type { Pool } from '@whaviso/shared/db'
import { NaoEncontrado } from '../../shared/http_errors'
import * as repo from './repo'
import type { OnboardingEtapa, OnboardingSaida } from './schemas'

const iso = (d: Date | null): string | null => (d ? d.toISOString() : null)

/** Funcao pura: monta o checklist e a metrica a partir dos sinais crus. */
export function montar(s: repo.SinaisLinha): OnboardingSaida {
  const etapas: OnboardingEtapa[] = [
    // Ordem de uso de uma loja nova. Horario, zona e motoboy nao tem marco de data proprio.
    { chave: 'horario', opcional: false, concluida: s.horarios_ok, concluida_em: null },
    { chave: 'cardapio', opcional: false, concluida: s.cardapio_em !== null, concluida_em: iso(s.cardapio_em) },
    { chave: 'zona', opcional: false, concluida: s.zona_ok, concluida_em: null },
    // Opcional: quem entrega por aplicativo (ou retirada) nao tem motoboy proprio.
    { chave: 'motoboy', opcional: true, concluida: s.motoboy_ok, concluida_em: null },
    // Opcional: sem a chave Pix da loja o pedido nao gera Pix de copia e cola, mas a loja abre.
    { chave: 'pix', opcional: true, concluida: s.pix_ok, concluida_em: null },
    { chave: 'numero', opcional: false, concluida: s.numero_em !== null, concluida_em: iso(s.numero_em) },
    {
      chave: 'primeiro_pedido',
      opcional: false,
      concluida: s.primeiro_pedido_em !== null,
      concluida_em: iso(s.primeiro_pedido_em),
    },
  ]
  // Etapa opcional nao entra na conta: sem ela o onboarding chega a 100%.
  const obrigatorias = etapas.filter((e) => !e.opcional)
  const concluidas = obrigatorias.filter((e) => e.concluida).length
  const minutos = s.primeiro_pedido_em
    ? Math.max(0, Math.round((s.primeiro_pedido_em.getTime() - s.criado_em.getTime()) / 60_000))
    : null
  return {
    loja_id: s.loja_id,
    etapas,
    concluidas,
    total: obrigatorias.length,
    percentual: Math.round((concluidas / obrigatorias.length) * 100),
    completo: concluidas === obrigatorias.length,
    iniciado_em: s.criado_em.toISOString(),
    primeiro_pedido_em: iso(s.primeiro_pedido_em),
    tempo_ate_primeiro_pedido_min: minutos,
  }
}

export async function obter(pool: Pool, lojaId: string): Promise<OnboardingSaida> {
  const s = await repo.sinais(pool, lojaId)
  if (!s) throw new NaoEncontrado()
  return montar(s)
}
