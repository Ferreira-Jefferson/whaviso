// Teste da trava de fase da trilha. Rode: node --test backend/scripts/personas/trilha-mapa/fases.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { estadoDaPersona, exigirLiberada, fecharFase } from './fases.mjs'
import { marcarRodada } from './historico.mjs'

const verde = (id, rodadas = [9]) => ({ id, rodadas, verificado: ['ok'], nao_testado: [], itens: [] })
const persona = (estacoes, fases_fechadas) => ({ persona: 'teste', estacoes, fases_fechadas })

test('fase 2 verde fica bloqueada enquanto a fase 1 tem etapa amarela', () => {
  const p = persona([verde('conta'), { ...verde('zonas'), nao_testado: ['raio'] }, verde('cozinha'), verde('caixa')])
  const est = estadoDaPersona(p)
  assert.equal(est.faseAberta, 1)
  assert.equal(est.etapas.get('zonas').cor, 'amarelo')
  assert.equal(est.etapas.get('cozinha').cor, 'bloqueada')
  assert.equal(est.etapas.get('caixa').cor, 'bloqueada')
})

test('fase 1 toda verde, mas sem fechamento gravado, ainda segura a fase 2', () => {
  const est = estadoDaPersona(persona([verde('conta'), verde('cozinha')]))
  assert.equal(est.faseAberta, 1)
  assert.equal(est.etapas.get('cozinha').cor, 'bloqueada')
})

test('verde da fase 2 conferido antes de a fase 1 fechar volta a amarelo', () => {
  const est = estadoDaPersona(persona([verde('conta', [9]), verde('cozinha', [6]), verde('despacho', [9])], { 1: 9 }))
  assert.equal(est.faseAberta, 2)
  assert.equal(est.etapas.get('cozinha').cor, 'amarelo')
  assert.equal(est.etapas.get('despacho').cor, 'verde')
})

test('fase fechada que regride bloqueia de novo as fases seguintes', () => {
  const p = persona([{ ...verde('conta'), itens: [{ id: 'x', estado: 'aberto' }] }, verde('cozinha')], { 1: 9 })
  const est = estadoDaPersona(p)
  assert.equal(est.faseAberta, 1)
  assert.equal(est.etapas.get('cozinha').cor, 'bloqueada')
})

test('etapa da equipe usa o campo fase', () => {
  const est = estadoDaPersona(persona([{ ...verde('caixa'), fase: 2 }, { ...verde('conta'), fase: 1, nao_testado: ['a'] }]))
  assert.equal(est.etapas.get('caixa').fase, 2)
  assert.equal(est.etapas.get('caixa').cor, 'bloqueada')
})

test('registro e marca de rodada recusam etapa bloqueada', () => {
  const p = persona([{ ...verde('conta'), nao_testado: ['a'] }, verde('cozinha')])
  assert.throws(() => exigirLiberada(p, 'cozinha'), /fase 1 ainda não fechou/)
  assert.throws(() => marcarRodada(p, 'cozinha', 9), /fase 1 ainda não fechou/)
  assert.doesNotThrow(() => marcarRodada(p, 'conta', 10))
})

test('fechar exige a fase aberta, tudo verde e a rodada em todas as etapas', () => {
  const p = persona([verde('conta', [9]), verde('loja', [8]), verde('cozinha', [9])])
  assert.throws(() => fecharFase(p, 2, 9), /fase aberta é a 1/)
  assert.throws(() => fecharFase(p, 1, 9), /não passou por: loja/)
  p.estacoes[1].rodadas = [8, 9]
  fecharFase(p, 1, 9)
  assert.deepEqual(p.fases_fechadas, { 1: 9 })
  assert.equal(estadoDaPersona(p).faseAberta, 2)
})
