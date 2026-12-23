// @vitest-environment node
import { beforeAll, describe, expect, it } from 'vitest'
import { fileURLToPath } from 'node:url'
import { ESLint } from 'eslint'

const RAIZ = fileURLToPath(new URL('..', import.meta.url))
let eslint

beforeAll(async () => {
  eslint = new ESLint({ cwd: RAIZ, overrideConfigFile: fileURLToPath(new URL('../eslint.kit.mjs', import.meta.url)), allowInlineConfig: false })
  await eslint.lintText('const a = 1', { filePath: 'src/modules/teste/Aquecer.tsx' })
}, 60_000)

async function regrasEm(codigo, arquivo = 'src/modules/teste/Tela.tsx') {
  const [r] = await eslint.lintText(codigo, { filePath: arquivo })
  return (r?.messages ?? []).map((m) => m.ruleId?.replace('kit/', '') ?? m.message)
}
const tela = (jsx, antes = '') => `${antes}\nexport function Tela({ x }) { return ${jsx} }`

const CASOS = {
  'cor-solta': {
    validos: [
      tela('<p className="bg-cartao text-tinta hover:bg-papel-2 border-l-4 border-barro">Pedido #1041</p>'),
      "const codigo = '#1041'",
      tela('<svg fill="currentColor" stroke="var(--color-linha)" />'),
      "const s = 'background:var(--color-tinta);color:var(--color-papel)'",
      tela("<div style={{ background: 'color-mix(in srgb, var(--color-salvia) 6%, transparent)' }} />"),
      tela('<div className="bg-[color-mix(in_srgb,var(--color-salvia)_8%,transparent)]" />'),
    ],
    invalidos: [
      tela('<p className="text-green-600">a</p>'),
      tela('<p className="hover:bg-black/5">a</p>'),
      tela('<p className="bg-[#fff]">a</p>'),
      tela('<p className={cn("p-2", x && "border-red-500/40")}>a</p>'),
      tela('<p className={`p-2 ${x ? "text-white" : ""}`}>a</p>'),
      "const TOM = { ok: 'bg-emerald-100' }",
      "const CORES = ['#1e4d3b']",
      tela('<svg fill="#4285F4" />'),
      tela("<div style={{ color: 'white' }} />"),
      tela("<div style={{ borderColor: '#123' }} />"),
      "const s = 'box-shadow:0 1px 3px rgba(0,0,0,.3)'",
      "const s = `color:#fff;opacity:${1}`",
    ],
  },
  'medida-solta': {
    validos: [
      tela('<div className="text-miudo rounded-card shadow-cartao p-2.5 grid-cols-[1fr_auto] max-h-[88vh] w-[340px] size-[15px]" />'),
      tela('<div className="pb-[env(safe-area-inset-bottom)] pl-[max(1rem,env(safe-area-inset-left))]" />'),
      tela('<div className="text-[color:var(--color-tinta)]" />'),
      tela('<div style={{ width: `${x}%`, borderRadius: 0 }} />'),
    ],
    invalidos: [
      tela('<p className="text-[13px]">a</p>'),
      tela('<p className="sm:shadow-[0_1px_2px_black]">a</p>'),
      tela('<p className="rounded-t-[3px]">a</p>'),
      tela('<p className="px-[9px]">a</p>'),
      tela('<p className="tracking-[0.06em]">a</p>'),
      "const BASE = 'gap-[7px]'",
      tela('<div style={{ fontSize: 11 }} />'),
      tela("<div style={{ boxShadow: '0 1px 2px var(--x)' }} />"),
      "const s = 'font:700 12px/1 Karla'",
    ],
  },
  'cor-de-texto': {
    validos: [
      tela('<p className="text-barro-texto bg-barro/10 border-folha">a</p>'),
      tela('<Trash2 className="size-4 text-barro" aria-hidden />', "import { Trash2 } from 'lucide-react'"),
      tela('<span className="text-folha"><Check /></span>', "import { Check } from 'lucide-react'"),
      tela('<Icone className={cn("size-4", x && "text-ambar")} />'),
      tela('<p className="text-2xl text-ambar-numero">9</p>'),
      tela('<p className={cn("tabular text-xl", "text-ambar-numero")}>9</p>'),
    ],
    invalidos: [
      tela('<p className="text-sm text-barro">a</p>'),
      tela('<a className="hover:text-folha">a</a>'),
      tela('<p className={x ? "text-dourado" : "text-tinta"}>a</p>'),
      tela('<span className="text-ambar/80">{x}</span>'),
      tela('<MoneyText className="text-barro" />'),
      "const TOM = { erro: 'bg-barro/10 text-barro' }",
      tela('<p className="text-sm text-ambar-numero">9</p>'),
      tela('<p className="text-ambar-numero sm:text-2xl">9</p>'),
    ],
  },
  'cor-de-texto-aviso': {
    validos: [tela('<p className="text-barro">a</p>'), tela('<Trash2 className="text-barro" />', "import { Trash2 } from 'lucide-react'")],
    invalidos: ["const COR = { ruim: 'text-barro' }", tela('<span className="text-folha" />'), "const cor = 'text-ambar-numero'", tela('<Contador cor="text-ambar-numero" />')],
  },
  'elemento-a-mao': {
    validos: [
      tela('<Button onClick={x}>a</Button>'),
      tela('<input type="hidden" name="a" />'),
      tela('<Janela role="dialog" />'),
    ],
    invalidos: [
      tela('<button>a</button>'),
      tela('<input />'),
      tela('<input type="file" />'),
      tela('<select />'),
      tela('<textarea />'),
      tela('<table />'),
      tela('<dialog />'),
      tela('<div role="dialog" />'),
      tela('<span role="switch" />'),
    ],
  },
  'imitacao-de-peca': {
    validos: [
      tela('<Card className="p-3">a</Card>'),
      tela('<div className="rounded-card border border-dashed border-linha" />'),
      tela('<span className="size-5 rounded-pill bg-salvia-claro text-mini font-bold">1</span>'),
      tela('<Link className="text-sm text-salvia underline">a</Link>'),
    ],
    invalidos: [
      tela('<div className="rounded-card border border-linha bg-cartao p-4">a</div>'),
      tela('<section className={cn("rounded-card border", x && "bg-papel-2")}>a</section>'),
      tela('<div className={MOLDURA}>a</div>', "const MOLDURA = 'rounded-card border border-linha'"),
      tela('<span className="rounded-pill bg-papel-2 px-2 py-0.5 text-xs font-bold">a</span>'),
      tela('<Link className="rounded-input bg-salvia px-8 py-3">a</Link>'),
      tela('<a className="rounded-pill border border-linha bg-cartao px-4 py-2">a</a>'),
    ],
  },
  'copia-de-peca': {
    validos: [
      'export function CardPedido() { return <article /> }',
      'export function Esqueleto() { return <Skeleton /> }',
      'const Carregando = () => <div><Spinner /></div>',
      "const Modal = 'janela'",
    ],
    invalidos: [
      'export function Button() { return <b /> }',
      'function BotaoIcone() { return <b /> }',
      'const Modal = () => <div />',
      'const MiniCard = () => <div />',
      'export default function Contador() { return <span /> }',
    ],
  },
  'escala-fora-do-kit': {
    validos: [tela('<div className="rounded-card rounded-full rounded-pill shadow-cartao shadow-none" />')],
    invalidos: [tela('<div className="rounded-lg" />'), tela('<div className="hover:shadow-sm" />')],
  },
}

describe.each(Object.entries(CASOS))('kit/%s', (regra, { validos, invalidos }) => {
  it.each(validos)('aceita: %s', async (codigo) => {
    expect(await regrasEm(codigo)).not.toContain(regra)
  })
  it.each(invalidos)('acusa: %s', async (codigo) => {
    expect(await regrasEm(codigo)).toContain(regra)
  })
})

describe('mensagens', () => {
  it('diz o token que tem o mesmo valor e a peça certa', async () => {
    const [r] = await eslint.lintText("const a = { color: '#a4543f' }\nexport const B = () => <select />", { filePath: 'src/modules/teste/Tela.tsx' })
    expect(r.messages[0].message).toContain('"barro"')
    expect(r.messages[1].message).toContain('Use Select')
  })
})

describe('exceção', () => {
  const linha = "const c = '#4285F4'"
  it('com motivo, na linha ou na linha de cima, cala a regra', async () => {
    expect(await regrasEm(`${linha} // kit-excecao: cor oficial da marca Google`)).toEqual([])
    expect(await regrasEm(`// kit-excecao: cor oficial da marca Google\n${linha}`)).toEqual([])
    expect(await regrasEm('export const A = () => (\n  <div>\n    {/* kit-excecao: botão exigido pelo provedor */}\n    <button />\n  </div>\n)')).toEqual([])
  })
  it('sem motivo continua acusando e avisa que falta o motivo', async () => {
    expect(await regrasEm(`${linha} // kit-excecao:`)).toEqual(expect.arrayContaining(['cor-solta', 'excecao-sem-motivo']))
  })
  it('longe da linha não vale, e eslint-disable também não', async () => {
    expect(await regrasEm(`// kit-excecao: motivo escrito longe\n\n${linha}`)).toContain('cor-solta')
    expect(await regrasEm(`// eslint-disable-next-line kit/cor-solta\n${linha}`)).toEqual(expect.arrayContaining(['cor-solta', 'excecao-sem-motivo']))
  })
})

describe('comentário que desliga a trava', () => {
  // Com os comentários do ESLint valendo, como no `npm run lint`.
  let lint
  beforeAll(() => {
    lint = new ESLint({ cwd: RAIZ, overrideConfigFile: fileURLToPath(new URL('../eslint.kit.mjs', import.meta.url)) })
  })
  const acusa = async (codigo, filePath = 'src/modules/teste/Tela.tsx') => {
    const [r] = await lint.lintText(codigo, { filePath })
    return (r?.messages ?? []).some((m) => m.ruleId === 'kit/disable-sem-regra')
  }
  const linha = "const c = '#4285F4'"

  it.each([
    ['arquivo inteiro, na primeira linha', `/* eslint-disable */\n${linha}`],
    ['arquivo inteiro, no meio', `${linha}\n/* eslint-disable */\n${linha}`],
    ['próxima linha', `// eslint-disable-next-line\n${linha}`],
    ['mesma linha', `${linha} // eslint-disable-line`],
    ['mesma linha, em bloco', `${linha} /* eslint-disable-line */`],
    ['só com descrição', `// eslint-disable-next-line -- porque sim\n${linha}`],
    ['dentro do JSX', 'export const A = () => (\n  <div>\n    {/* eslint-disable-next-line */}\n    <button />\n  </div>\n)'],
    ['regra do kit ajustada', `/* eslint kit/cor-solta: off */\n${linha}`],
    ['o próprio relato desligado', `/* eslint kit/disable-sem-regra: off */\n/* eslint-disable */\n${linha}`],
  ])('reprova: %s', async (_, codigo) => {
    expect(await acusa(codigo)).toBe(true)
  })

  it.each([
    ['com o nome da regra', '// eslint-disable-next-line react-hooks/exhaustive-deps\nconst a = 1'],
    ['com o nome e a descrição', '// eslint-disable-next-line react-refresh/only-export-components -- motivo\nconst a = 1'],
    ['o enable', '/* eslint-enable */\nconst a = 1'],
    ['comentário de linha sem -line, que o ESLint ignora', '// eslint-disable\nconst a = 1'],
    ['texto que só cita', "const a = '/* eslint-disable */'"],
  ])('aceita: %s', async (_, codigo) => {
    expect(await acusa(codigo)).toBe(false)
  })

  it('vale nos testes e não vale na biblioteca', async () => {
    expect(await acusa('/* eslint-disable */\nconst a = 1', 'src/modules/teste/Tela.test.tsx')).toBe(true)
    expect(await acusa('/* eslint-disable */\nconst a = 1', 'src/shared/ui/Peca.tsx')).toBe(false)
  })
})

describe('território', () => {
  it.each(['src/shared/ui/Peca.tsx', 'src/modules/teste/Tela.test.tsx', 'src/qa/mocks.ts'])('não mede %s', async (arquivo) => {
    expect(await regrasEm("const c = '#fff000'", arquivo)).not.toContain('cor-solta')
  })
})
