// Textos do modulo equipe: nome de cada cargo e o que ele pode e nao pode. Espelha a grade padrao do
// backend (migrations 0072/0073: papel_permissoes). A api decide o acesso real; isto so explica.
import type { PapelMembro } from '@/shared/contracts/_generated/enums'

export const ROTULO_CARGO: Record<PapelMembro, string> = {
  dono: 'Dono',
  gerente: 'Gerente',
  atendente: 'Atendente',
  convidado: 'Convidado',
  financeiro: 'Financeiro',
}

export interface ResumoCargo {
  cargo: 'gerente' | 'atendente' | 'financeiro' | 'convidado'
  titulo: string
  pode: string[]
  naoPode: string[]
}

export const RESUMO_CARGOS: readonly ResumoCargo[] = [
  {
    cargo: 'gerente',
    titulo: 'Gerente da loja',
    pode: [
      'Ver e atender pedidos e conversas só das lojas liberadas',
      'Ver relatórios, clientes, custos e contas a pagar dessas lojas',
      'Editar o perfil e o cardápio das lojas liberadas',
      'Ver e remover quem trabalha só nas lojas liberadas',
    ],
    naoPode: [
      'Ver o faturamento ou os dados das outras lojas',
      'Mexer na conta, no plano ou na fatura',
      'Cadastrar ou trocar as chaves da IA, do WhatsApp e do Pix',
      'Convidar alguém para outra loja, como gerente ou como dono',
    ],
  },
  {
    cargo: 'atendente',
    titulo: 'Atendente',
    pode: ['Ver e atender pedidos e conversas das lojas liberadas', 'Ver e cadastrar clientes'],
    naoPode: ['Ver relatórios e custos', 'Mexer na conta, no plano ou na loja', 'Convidar pessoas'],
  },
  {
    cargo: 'financeiro',
    titulo: 'Financeiro',
    pode: [
      'Abrir e fechar o caixa e ver os relatórios das lojas liberadas',
      'Cuidar das contas a pagar, dos fornecedores e do acerto do motoboy',
      'Ver os custos e emitir notas fiscais',
    ],
    naoPode: [
      'Mexer no cardápio, na equipe, nos canais e no atendente',
      'Ver ou trocar a chave Pix',
      'Ver o telefone dos clientes',
      'Convidar pessoas',
    ],
  },
  {
    cargo: 'convidado',
    titulo: 'Convidado (só leitura)',
    pode: ['Ver pedidos, clientes, cardápio e relatórios das lojas liberadas, sem mudar nada'],
    naoPode: [
      'Criar, editar ou cancelar nada',
      'Atender conversas',
      'Ver o telefone dos clientes',
      'Mexer na conta, na equipe ou nas chaves',
      'Convidar pessoas',
    ],
  },
]

import type { Convite, Membro } from './api'

/** Nome do membro na lista: o nome do perfil, senão o e-mail, senão "Sem e-mail". */
export function rotuloMembro(m: Pick<Membro, 'nome' | 'email'>): string {
  return m.nome || m.email || 'Sem e-mail'
}

/** Convites pendentes da mesma pessoa e do mesmo cargo viram uma linha só, com todas as lojas dela. */
export interface GrupoConvite {
  chave: string
  email: string | null
  papel: Convite['papel']
  convites: Convite[]
  /** Menor data de validade do grupo. */
  expira_em: string
}

export function agruparConvites(convites: readonly Convite[]): GrupoConvite[] {
  const grupos = new Map<string, GrupoConvite>()
  for (const c of convites) {
    // Convite por link (sem e-mail) nunca junta com outro: cada link é de uma pessoa diferente.
    const chave = c.email ? `${c.email.toLowerCase()}|${c.papel}` : c.id
    const g = grupos.get(chave)
    if (!g) grupos.set(chave, { chave, email: c.email, papel: c.papel, convites: [c], expira_em: c.expira_em })
    else {
      g.convites.push(c)
      if (c.expira_em < g.expira_em) g.expira_em = c.expira_em
    }
  }
  return [...grupos.values()]
}
