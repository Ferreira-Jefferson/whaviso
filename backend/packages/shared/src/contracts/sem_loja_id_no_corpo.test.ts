import { describe, it, expect } from 'vitest'
import type { z } from 'zod'
import * as contratos from './index'

// O api_client do front recusa, antes de enviar, todo corpo que tenha a chave `loja_id`
// (a loja ativa vai só no header x-loja-id). Um contrato de entrada com `loja_id` no corpo
// passa nos testes da api, mas a tela falha sem nenhum erro HTTP. Para mandar outra loja no
// corpo, use outro nome, como `loja_destino_id`.

// Rotas do operador da plataforma: a tela não manda `loja_id` nelas.
const PERMITIDOS = new Set(['AssinaturaCriar'])

type Def = {
  type?: string
  shape?: Record<string, z.ZodType>
  innerType?: z.ZodType
  element?: z.ZodType
  options?: z.ZodType[]
  in?: z.ZodType
  left?: z.ZodType
  right?: z.ZodType
}

function caminhosComLojaId(schema: z.ZodType, caminho: string, vistos = new Set<unknown>()): string[] {
  if (vistos.has(schema)) return []
  vistos.add(schema)
  const def = (schema as unknown as { _zod?: { def?: Def } })._zod?.def
  if (!def) return []
  const filhos: Array<[z.ZodType, string]> = []
  if (def.shape) {
    for (const [k, v] of Object.entries(def.shape)) {
      if (k === 'loja_id') return [`${caminho}.loja_id`]
      filhos.push([v, `${caminho}.${k}`])
    }
  }
  for (const s of [def.innerType, def.element, def.in, def.left, def.right]) if (s) filhos.push([s, caminho])
  for (const s of def.options ?? []) filhos.push([s, caminho])
  return filhos.flatMap(([s, c]) => caminhosComLojaId(s, c, vistos))
}

describe('contratos de entrada', () => {
  it('nenhum corpo de entrada tem a chave loja_id', () => {
    const achados = Object.entries(contratos)
      .filter(([nome, v]) => /(Entrada|Criar|Atualizar|Patch|Body)$/.test(nome) && !PERMITIDOS.has(nome)
        && typeof v === 'object' && v !== null && '_zod' in v)
      .flatMap(([nome, v]) => caminhosComLojaId(v as z.ZodType, nome))
    expect(achados).toEqual([])
  })

  it('o teste acha loja_id quando ele existe', () => {
    expect(caminhosComLojaId(contratos.AssinaturaCriar, 'AssinaturaCriar')).toEqual(['AssinaturaCriar.loja_id'])
  })
})
