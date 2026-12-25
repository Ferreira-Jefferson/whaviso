// Rotulos, destinos e formatacao do checklist de onboarding. As etapas e a ordem vem do servidor.
import type { EtapaOnboarding, OnboardingSaida } from '@/shared/contracts/_generated/onboarding'
import type { ChavePermissao } from '@/shared/permissoes'

export interface InfoEtapa {
  titulo: string
  descricao: string
  /** Rota do painel onde a etapa se cumpre. */
  destino: string
  acao: string
  /** Permissão que o cargo precisa para fazer a etapa. Quem não tem não vê a etapa. */
  permissao: ChavePermissao
}

export const INFO_ETAPA: Record<EtapaOnboarding, InfoEtapa> = {
  horario: {
    titulo: 'Horário de atendimento',
    descricao: 'Diga em que dias e horas a loja abre. Em Lojas, toque em Editar e abra a aba Horários.',
    destino: '/lojas?editar=horarios',
    acao: 'Definir horário',
    permissao: 'lojas:gerir',
  },
  cardapio: {
    titulo: 'Cardápio',
    descricao: 'Cadastre ao menos um item ativo, à mão, importando uma foto do cardápio ou trazendo de outra loja sua.',
    destino: '/cardapio',
    acao: 'Montar cardápio',
    permissao: 'cardapio:gerir',
  },
  zona: {
    titulo: 'Bairros de entrega',
    descricao: 'Cadastre onde você entrega e quanto cobra. Em Lojas, toque em Editar e abra a aba Entrega.',
    destino: '/lojas?editar=entrega',
    acao: 'Cadastrar bairros',
    permissao: 'lojas:gerir',
  },
  motoboy: {
    titulo: 'Motoboy (opcional)',
    descricao: 'Só se você tem motoboy próprio. Na tela Motoboys, toque em Novo motoboy e cadastre o nome e o telefone dele. Se usa entregador de aplicativo, pule esta etapa.',
    destino: '/motoboys',
    acao: 'Cadastrar motoboy',
    permissao: 'pessoas:gerir',
  },
  pix: {
    titulo: 'Chave Pix (opcional)',
    descricao: 'Para receber por Pix, cadastre a chave desta loja em Financeiro, Pagamentos, aba Chave Pix. Cada loja tem a sua chave. Se você só recebe na entrega, pule esta etapa.',
    destino: '/pagamentos?aba=pix',
    acao: 'Cadastrar chave Pix',
    permissao: 'pagamentos:pix_trocar',
  },
  numero: {
    titulo: 'Número de WhatsApp',
    descricao: 'Conecte o número que vai atender os pedidos dos seus clientes.',
    destino: '/canais',
    acao: 'Conectar número',
    permissao: 'numeros_whatsapp:conectar',
  },
  primeiro_pedido: {
    titulo: 'Primeiro pedido',
    descricao: 'Receba o primeiro pedido real. É o sinal de que tudo está funcionando.',
    destino: '/pedidos',
    acao: 'Ver pedidos',
    permissao: 'pedidos:ver',
  },
}

/** Etapas que o cargo pode fazer, na ordem do servidor. Sem a grade (ainda carregando), nenhuma. */
export function etapasDoCargo(etapas: OnboardingSaida['etapas'], pode: (p: ChavePermissao) => boolean): OnboardingSaida['etapas'] {
  return etapas.filter((e) => pode(INFO_ETAPA[e.chave].permissao))
}

/** Primeira etapa obrigatória e pendente do cargo: é o "próximo passo" da faixa e da lista. */
export function proximaEtapaDoCargo(etapas: OnboardingSaida['etapas'], pode: (p: ChavePermissao) => boolean) {
  return etapasDoCargo(etapas, pode).find((e) => !e.concluida && !e.opcional)
}

/** Minutos em texto curto: "35 min", "2 h 10 min", "3 dias 4 h". */
export function formatarDuracao(min: number): string {
  if (min < 1) return 'menos de 1 min'
  if (min < 60) return `${min} min`
  const horas = Math.floor(min / 60)
  const resto = min % 60
  if (horas < 24) return resto === 0 ? `${horas} h` : `${horas} h ${resto} min`
  const dias = Math.floor(horas / 24)
  const hrs = horas % 24
  const d = dias === 1 ? '1 dia' : `${dias} dias`
  return hrs === 0 ? d : `${d} ${hrs} h`
}
