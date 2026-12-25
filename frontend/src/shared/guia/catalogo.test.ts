// O Guia não pode envelhecer em silêncio: toda parte citada existe na tela, toda marca da tela tem
// texto, e o texto segue o português simplificado (frase curta, uma instrução por frase).
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { CONTEUDO, TAREFAS } from './catalogo'

const SRC = join(__dirname, '../..')
function telas(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n)
    return statSync(p).isDirectory() ? telas(p) : /(?<!\.test)\.tsx$/.test(n) ? [readFileSync(p, 'utf8')] : []
  })
}
const marcas = new Set(telas(join(SRC, 'modules')).flatMap((t) => [...t.matchAll(/\b(?:data-guia|guia)="([^"]+)"/g)].map((m) => m[1]!)))
const partes = CONTEUDO.flatMap((c) => c.partes)
const citadas = new Set([...partes.map((p) => p.id), ...TAREFAS.flatMap((t) => t.passos.map((p) => p.alvo))])

describe('catálogo do Guia', () => {
  it('toda parte e todo passo apontam para uma marca que existe na tela', () => {
    expect([...citadas].filter((id) => !marcas.has(id))).toEqual([])
  })

  it('toda marca da tela é explicada', () => {
    expect([...marcas].filter((id) => !citadas.has(id))).toEqual([])
  })

  it('ids não se repetem', () => {
    expect(new Set(partes.map((p) => p.id)).size).toBe(partes.length)
    expect(new Set(TAREFAS.map((t) => t.id)).size).toBe(TAREFAS.length)
  })

  it('nenhuma frase passa de 20 palavras', () => {
    const textos = [
      ...CONTEUDO.map((c) => c.resumo),
      ...partes.flatMap((p) => [p.oQueE, p.quandoUsar]),
      ...TAREFAS.flatMap((t) => t.passos.flatMap((p) => [p.texto, p.seFaltar ?? ''])),
    ]
    const longas = textos.flatMap((t) => t.split(/[.!?]\s*/)).filter((f) => f.split(/\s+/).length > 20)
    expect(longas).toEqual([])
  })

  it('o passo que avança sozinho tem um passo seguinte', () => {
    expect(TAREFAS.filter((t) => t.passos.at(-1)?.avancaSozinho).map((t) => t.id)).toEqual([])
  })
})
