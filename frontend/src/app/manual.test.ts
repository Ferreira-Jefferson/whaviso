// O PDF para baixar é gerado à parte: este teste avisa quando os textos mudaram e o PDF não.
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { dadosDoManual } from './manual_dados'

it('o manual em PDF está em dia com os textos do Guia e do menu', () => {
  const atual = createHash('sha256').update(JSON.stringify(dadosDoManual())).digest('hex')
  const gerado = readFileSync(join(__dirname, '../../scripts/manual.sha256'), 'utf8').trim()
  expect(atual, 'Rode "npm run manual:pdf" e inclua o PDF no commit.').toBe(gerado)
})
