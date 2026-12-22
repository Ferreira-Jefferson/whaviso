// Teste da contagem e do filtro da revisão. Rode: node --test backend/scripts/personas/trilha-mapa/revisao.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { contarRev, aMudar, estadoTema } from './revisao.mjs'

const ponto = (tipo, impl) => ({ revisao: { tipo, ...(impl ? { implementacao: { estado: impl } } : {}) } })

test('a contagem inclui feitos e parciais além dos tipos', () => {
  const c = contarRev([ponto('simplificar', 'feito'), ponto('corrigir', 'parcial'), ponto('remover'), ponto('ok')])
  assert.deepEqual(c, { corrigir: 1, simplificar: 1, remover: 1, ok: 1, feito: 1, parcial: 1 })
})

test('o filtro "só a mudar" esconde o feito e mantém o parcial', () => {
  assert.equal(aMudar(ponto('simplificar', 'feito')), false)
  assert.equal(aMudar(ponto('simplificar', 'parcial')), true)
  assert.equal(aMudar(ponto('corrigir')), true)
  assert.equal(aMudar(ponto('ok')), false)
})

test('estado do tema: feito, parcial ou nenhum', () => {
  assert.equal(estadoTema([ponto('simplificar', 'feito'), ponto('simplificar', 'feito')]), 'feito')
  assert.equal(estadoTema([ponto('simplificar', 'feito'), ponto('simplificar')]), 'parcial')
  assert.equal(estadoTema([ponto('simplificar', 'parcial')]), 'parcial')
  assert.equal(estadoTema([ponto('simplificar')]), null)
})

test('o ícone do selo: seta sem implementação, ½ no parcial, ✓ no feito', async () => {
  const { glifoSelo } = await import('./revisao.mjs')
  assert.equal(glifoSelo('simplificar', null, '↓'), '↓')
  assert.equal(glifoSelo('simplificar', 'parcial', '↓'), '½')
  assert.equal(glifoSelo('simplificar', 'feito', '↓'), '✓')
  assert.equal(glifoSelo('ok', 'feito', '✓'), '✓')
})

test('a cor do selo: feito vira azul em qualquer veredito; o resto mantém o veredito', async () => {
  const { corSelo } = await import('./revisao.mjs')
  assert.equal(corSelo('corrigir', 'feito', 'laranja'), 'var(--concluido)')
  assert.equal(corSelo('remover', 'feito', 'roxo'), 'var(--concluido)')
  assert.equal(corSelo('corrigir', 'parcial', 'laranja'), 'laranja')
  assert.equal(corSelo('corrigir', null, 'laranja'), 'laranja')
  assert.equal(corSelo('ok', null, 'verde'), 'verde')
})
