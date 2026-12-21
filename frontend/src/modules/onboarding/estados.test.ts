// Cada passo leva a uma rota que existe e à aba que a tela de destino abre (tema 22: nenhum link errado).
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ROTAS } from '@/app/rotas'
import { PERMISSAO_DO_ENDPOINT } from '@/shared/permissoes'
import { INFO_ETAPA, etapasDoCargo, proximaEtapaDoCargo } from './estados'

const CHAVES = new Set<string>(Object.values(PERMISSAO_DO_ENDPOINT))
const etapa = (chave: keyof typeof INFO_ETAPA, concluida = false, opcional = false) => ({ chave, concluida, opcional, concluida_em: null })

describe('destinos das etapas', () => {
  it.each(Object.entries(INFO_ETAPA))('%s: a rota existe no registry', (_chave, info) => {
    const caminho = new URL(info.destino, 'http://x').pathname.slice(1)
    expect(ROTAS.some((r) => r.caminho === caminho), info.destino).toBe(true)
  })

  it('o parâmetro de aba de cada destino é o que a tela de destino lê', () => {
    const lojas = readFileSync('src/modules/lojas/pages/Lojas.tsx', 'utf8')
    const pagamentos = readFileSync('src/modules/pagamentos/pages/Pagamentos.tsx', 'utf8')
    expect(new URL(INFO_ETAPA.horario.destino, 'http://x').searchParams.get('editar')).toBe('horarios')
    expect(new URL(INFO_ETAPA.zona.destino, 'http://x').searchParams.get('editar')).toBe('entrega')
    expect(lojas).toMatch(/abaPedida !== 'horarios' && abaPedida !== 'entrega'/)
    expect(new URL(INFO_ETAPA.pix.destino, 'http://x').searchParams.get('aba')).toBe('pix')
    expect(pagamentos).toMatch(/params\.get\('aba'\) === 'pix'/)
  })

  it('toda etapa pede uma permissão que a api conhece', () => {
    for (const info of Object.values(INFO_ETAPA)) expect(CHAVES.has(info.permissao), info.permissao).toBe(true)
  })
})

describe('etapas por cargo', () => {
  const todas = [etapa('horario'), etapa('cardapio', true), etapa('numero'), etapa('primeiro_pedido')]

  it('o cargo vê só as etapas que pode fazer', () => {
    const gerente = etapasDoCargo(todas, (p) => p !== 'numeros_whatsapp:conectar')
    expect(gerente.map((e) => e.chave)).toEqual(['horario', 'cardapio', 'primeiro_pedido'])
  })

  it('o próximo passo pula o que é de outro cargo e o que já está feito', () => {
    expect(proximaEtapaDoCargo(todas, () => true)?.chave).toBe('horario')
    expect(proximaEtapaDoCargo(todas, (p) => p === 'numeros_whatsapp:conectar')?.chave).toBe('numero')
    expect(proximaEtapaDoCargo(todas, () => false)).toBeUndefined()
  })
})
