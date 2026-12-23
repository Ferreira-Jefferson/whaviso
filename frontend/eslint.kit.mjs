// Regras do kit de interface: nada de cor, medida ou peça inventada fora de src/shared/ui.
// O eslint.config.mjs soma esta lista no fim (a trava do `npm run lint`) e o medidor
// (`npm run kit:medir`) usa a mesma. Não há `ignores` global aqui, para a soma não desligar outras regras.
import tseslint from 'typescript-eslint'
import plugin from './eslint-kit/plugin.mjs'

const AVISOS = new Set(['cor-de-texto-aviso', 'escala-fora-do-kit'])

export default [
  // Comentário que desliga a trava reprova em todo o src fora da biblioteca, inclusive nos testes.
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/shared/ui/**', 'src/shared/contracts/_generated/**'],
    languageOptions: { parser: tseslint.parser, parserOptions: { ecmaFeatures: { jsx: true } } },
    plugins: { kit: plugin },
    processor: 'kit/comentarios',
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    // Fora do medidor: a biblioteca, os testes, o harness de QA e os contratos gerados.
    ignores: [
      'src/shared/ui/**',
      'src/qa/**',
      'src/dev/**',
      'src/shared/contracts/_generated/**',
      'src/test-setup.ts',
      '**/*.test.{ts,tsx}',
      '**/tests/**',
      '**/test/**',
    ],
    languageOptions: { parser: tseslint.parser, parserOptions: { ecmaFeatures: { jsx: true } } },
    plugins: { kit: plugin },
    rules: Object.fromEntries(Object.keys(plugin.rules).map((nome) => [`kit/${nome}`, AVISOS.has(nome) ? 'warn' : 'error'])),
  },
]
