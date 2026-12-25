// O que dá para reaproveitar entre lojas da mesma conta. Só cadastro: pedido, venda, caixa e valor a
// pagar são sempre de uma loja só e não têm rota de cópia.
import type { ChavePermissao } from '@/shared/permissoes'

export type AreaTrazer = 'cardapio' | 'entrega' | 'motoboys' | 'pessoas'

interface DefinicaoArea {
  rotulo: string
  /** O que vem e o que não vem, na língua do dono. */
  dica: string
  permissao: ChavePermissao
  rota: string
  /** Substantivo do resultado: "17 itens trazidos". */
  contar: (n: number) => string
}

export const AREAS: Record<AreaTrazer, DefinicaoArea> = {
  cardapio: {
    rotulo: 'Cardápio',
    dica: 'Categorias, itens ligados, preços e opções. Depois, cada loja muda o seu.',
    permissao: 'cardapio:gerir',
    rota: '/cardapio/trazer',
    contar: (n) => (n === 1 ? '1 item trazido' : `${n} itens trazidos`),
  },
  entrega: {
    rotulo: 'Bairros e preços de entrega',
    dica: 'Taxa do cliente e valor do motoboy. Depois, cada loja muda o seu preço.',
    permissao: 'zonas_entrega:gerir',
    rota: '/zonas/trazer',
    contar: (n) => (n === 1 ? '1 área trazida' : `${n} áreas trazidas`),
  },
  motoboys: {
    rotulo: 'Motoboys',
    dica: 'Continua sendo a mesma pessoa: trocar Pix, veículo ou placa vale em todas as lojas dela. Diária e valor fixo não vêm, para você não pagar duas vezes.',
    permissao: 'pessoas:gerir',
    rota: '/motoboys-conta/trazer',
    contar: (n) => (n === 1 ? '1 motoboy trazido' : `${n} motoboys trazidos`),
  },
  pessoas: {
    rotulo: 'Funcionários',
    dica: 'Nome, cargo, telefone e observações. Escala e acesso ao painel não vêm.',
    permissao: 'pessoas:gerir',
    rota: '/pessoas/trazer',
    contar: (n) => (n === 1 ? '1 funcionário trazido' : `${n} funcionários trazidos`),
  },
}

export function textoResultado(area: AreaTrazer, r: { copiados: number; ignorados: number }): string {
  if (r.copiados === 0 && r.ignorados === 0) return 'a outra loja não tem nada para trazer.'
  const jaTinha = r.ignorados === 1 ? '1 já existia aqui e ficou como estava' : `${r.ignorados} já existiam aqui e ficaram como estavam`
  if (r.copiados === 0) return `nada novo. ${jaTinha}.`
  return `${AREAS[area].contar(r.copiados)}.${r.ignorados > 0 ? ` ${jaTinha}.` : ''}`
}
