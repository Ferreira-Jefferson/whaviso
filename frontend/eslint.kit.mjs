// Regras do kit de interface: nada de cor, medida ou peça inventada fora de src/shared/ui.
// Hoje é o medidor (`npm run kit:medir`). Para ligar a trava, o eslint.config.mjs acrescenta
// `...kit` à lista. Não há `ignores` global aqui, para a soma não desligar outras regras.
import tseslint from 'typescript-eslint'
import plugin from './eslint-kit/plugin.mjs'

const AVISOS = new Set(['cor-de-texto-aviso', 'escala-fora-do-kit'])

export default [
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
