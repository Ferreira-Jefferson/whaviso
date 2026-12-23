// Rotulos e cores das categorias de custo externo.
import type { CategoriaCusto } from '@/shared/contracts/_generated/custos'

export const ROTULO_CATEGORIA: Record<CategoriaCusto, string> = {
  llm: 'Atendente automático (IA)',
  whatsapp: 'Mensagens de WhatsApp',
  mapas: 'Mapas e rotas',
  fiscal: 'Emissão fiscal',
}

export const TOM_CATEGORIA: Record<CategoriaCusto, 'salvia' | 'folha' | 'revisao' | 'ambar'> = {
  llm: 'salvia',
  whatsapp: 'folha',
  mapas: 'revisao',
  fiscal: 'ambar',
}

export const CATEGORIAS: readonly CategoriaCusto[] = ['llm', 'whatsapp', 'mapas', 'fiscal']
