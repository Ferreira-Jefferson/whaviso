#!/usr/bin/env node
// Conta o que foge do kit de interface, por módulo e por regra.
// Uso: node scripts/kit-medir.mjs [módulo...] [--detalhe] [--json]
// Sai com 1 quando há infração (aviso não reprova), 2 quando o medidor falha.
import { relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ESLint } from 'eslint'
import { excecoesUsadas } from '../eslint-kit/comum.mjs'

const RAIZ = fileURLToPath(new URL('..', import.meta.url))
const args = process.argv.slice(2)
const detalhe = args.includes('--detalhe')
const json = args.includes('--json')
const filtros = args.filter((a) => !a.startsWith('--')).map((a) => a.replace(/\\/g, '/').replace(/^(src\/)?(modules\/)?|\/$/g, ''))

const caminhoDe = (arquivo) => relative(RAIZ, arquivo).replace(/\\/g, '/')
function moduloDe(caminho) {
  const [, primeiro, segundo] = caminho.split('/')
  if (primeiro === 'modules') return segundo
  if (primeiro === 'shared') return `shared/${segundo}`
  return segundo ? primeiro : 'raiz'
}
const passa = (arquivo) => {
  const caminho = caminhoDe(arquivo)
  const modulo = moduloDe(caminho)
  return !filtros.length || filtros.some((f) => modulo === f || modulo.startsWith(`${f}/`) || caminho.startsWith(`src/${f}`))
}

async function medir() {
  const eslint = new ESLint({
    cwd: RAIZ,
    overrideConfigFile: fileURLToPath(new URL('../eslint.kit.mjs', import.meta.url)),
    // eslint-disable de outras regras não interessa aqui, e não pode esconder infração do kit.
    allowInlineConfig: false,
  })
  const resultados = (await eslint.lintFiles(['src/**/*.{ts,tsx}'])).filter((r) => passa(r.filePath))
  const achados = resultados.flatMap((r) =>
    r.messages.map((m) => ({
      arquivo: caminhoDe(r.filePath),
      linha: m.line,
      regra: m.ruleId?.replace('kit/', '') ?? 'erro-de-leitura',
      aviso: m.severity === 1,
      mensagem: m.message,
    })),
  )
  return { achados, excecoes: excecoesUsadas.filter((e) => passa(e.arquivo)).map((e) => ({ ...e, arquivo: caminhoDe(e.arquivo) })) }
}

function tabela(achados) {
  const regras = [...new Set(achados.map((a) => a.regra))].sort()
  const modulos = new Map()
  for (const a of achados) {
    const nome = moduloDe(a.arquivo)
    const linha = modulos.get(nome) ?? { erros: 0, avisos: 0, regras: {} }
    linha[a.aviso ? 'avisos' : 'erros']++
    linha.regras[a.regra] = (linha.regras[a.regra] ?? 0) + 1
    modulos.set(nome, linha)
  }
  const largura = Math.max(10, ...[...modulos.keys()].map((n) => n.length))
  const sigla = (i) => `R${i + 1}`
  const col = (v) => String(v).padStart(5)
  const linhaDe = (nome, l) => `${nome.padEnd(largura)}${col(l.erros)}${col(l.avisos)} |${regras.map((r) => col(l.regras[r] ?? '.')).join('')}`
  const total = { erros: 0, avisos: 0, regras: {} }
  for (const l of modulos.values()) {
    total.erros += l.erros
    total.avisos += l.avisos
    for (const [r, n] of Object.entries(l.regras)) total.regras[r] = (total.regras[r] ?? 0) + n
  }
  console.log(`${'módulo'.padEnd(largura)}${col('erro')}${col('aviso')} |${regras.map((_, i) => col(sigla(i))).join('')}`)
  for (const [nome, l] of [...modulos].sort((a, b) => b[1].erros - a[1].erros || b[1].avisos - a[1].avisos)) console.log(linhaDe(nome, l))
  console.log(linhaDe('TOTAL', total))
  console.log(`\n${regras.map((r, i) => `${sigla(i)} = ${r} (${total.regras[r]})`).join('\n')}`)
}

try {
  const { achados, excecoes } = await medir()
  const erros = achados.filter((a) => !a.aviso).length
  if (json) {
    console.log(JSON.stringify({ achados, excecoes }))
  } else {
    if (detalhe) {
      for (const a of achados) console.log(`${a.arquivo}:${a.linha}  [${a.aviso ? 'aviso ' : ''}${a.regra}] ${a.mensagem}`)
      for (const e of excecoes) console.log(`${e.arquivo}:${e.linha}  [exceção ${e.regra}] ${e.motivo}`)
      if (achados.length) console.log('')
    }
    if (achados.length) tabela(achados)
    console.log(`\n${erros} infrações, ${achados.length - erros} avisos, ${excecoes.length} exceções com motivo.`)
    if (achados.length && !detalhe) console.log('Para ver arquivo e linha: npm run kit:medir -- <módulo> --detalhe')
  }
  process.exitCode = erros ? 1 : 0
} catch (erro) {
  console.error(`O medidor falhou: ${erro.stack ?? erro}`)
  process.exitCode = 2
}
