// O mapa de permissões do front sai das rotas da api (gen:permissoes). Este teste falha quando
// uma rota ganha ou troca de `exigirPermissao` e o arquivo gerado no front não acompanha.
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

describe('mapa de permissões gerado para o front', () => {
  it('está em sincronia com as rotas da api (rode `npm run gen:permissoes` se falhar)', () => {
    const backend = resolve(__dirname, '../../../../..')
    const saida = execFileSync(
      process.execPath,
      ['--import', 'tsx', 'scripts/gen_permissoes/index.mjs', '--check'],
      { cwd: backend, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
    )
    expect(saida).toContain('em sincronia')
  }, 60_000)
})
