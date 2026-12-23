// Vite do front AGORA: a config do app, com cache próprio para não mexer no cache do outro dev server.
import base from '../../../frontend/vite.config.ts'
import { fileURLToPath } from 'node:url'

export default (env) => ({
  ...base(env),
  root: fileURLToPath(new URL('../../../frontend', import.meta.url)),
  cacheDir: process.env.LAB_VITE_CACHE,
})
