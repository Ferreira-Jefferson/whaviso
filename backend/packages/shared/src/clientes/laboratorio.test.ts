import { describe, expect, it } from 'vitest'
import { FakeClienteFiscal } from './fakes/fiscal'
import { criarFiscalFocusDoAmbiente } from './fiscal_focus'
import {
  criarLlmLaboratorio,
  criarMapasLaboratorio,
  embeddingLaboratorio,
  intencaoLaboratorio,
  laboratorioLigado,
  recusarLaboratorioEmProducao,
  DIM_EMBEDDING_LABORATORIO,
} from './laboratorio'
import { criarMapasOsmDoAmbiente } from './mapas_osm'

const REAL_MAPAS = {
  API_MAPAS_NOMINATIM_URL: 'https://nominatim.exemplo.test',
  API_MAPAS_OSRM_URL: 'https://osrm.exemplo.test',
  API_MAPAS_CONTATO: 'contato@exemplo.test',
}

describe('gate do laboratório', () => {
  it('só liga com LABORATORIO_PERSONAS=1 fora de produção', () => {
    expect(laboratorioLigado({})).toBe(false)
    expect(laboratorioLigado({ LABORATORIO_PERSONAS: '0' })).toBe(false)
    expect(laboratorioLigado({ LABORATORIO_PERSONAS: '1', NODE_ENV: 'development' })).toBe(true)
    expect(laboratorioLigado({ LABORATORIO_PERSONAS: '1' })).toBe(true)
  })

  it('produção nunca liga falso e o boot recusa a variável', () => {
    const env = { LABORATORIO_PERSONAS: '1', NODE_ENV: 'production' }
    expect(laboratorioLigado(env)).toBe(false)
    expect(() => recusarLaboratorioEmProducao(env)).toThrow(/LABORATORIO_PERSONAS/)
    expect(() => recusarLaboratorioEmProducao({ NODE_ENV: 'production' })).not.toThrow()
    expect(() => recusarLaboratorioEmProducao({ LABORATORIO_PERSONAS: '1', NODE_ENV: 'development' })).not.toThrow()
  })

  it('mapas: sem a variável usa o provedor real (ou nada); com ela, o falso', () => {
    expect(criarMapasOsmDoAmbiente({})).toBeNull()
    const real = criarMapasOsmDoAmbiente(REAL_MAPAS)
    expect(real).not.toBeNull()
    expect(criarMapasOsmDoAmbiente({ ...REAL_MAPAS, LABORATORIO_PERSONAS: '1' })).not.toBe(real)
    expect(criarMapasOsmDoAmbiente({ LABORATORIO_PERSONAS: '1' })).not.toBeNull()
    expect(criarMapasOsmDoAmbiente({ LABORATORIO_PERSONAS: '1', NODE_ENV: 'production' })).toBeNull()
  })

  it('fiscal: sem a variável não há emissor falso; com ela há', () => {
    expect(criarFiscalFocusDoAmbiente({})).toBeNull()
    expect(criarFiscalFocusDoAmbiente({ LABORATORIO_PERSONAS: '1' })).toBeInstanceOf(FakeClienteFiscal)
    expect(criarFiscalFocusDoAmbiente({ LABORATORIO_PERSONAS: '1', NODE_ENV: 'production' })).toBeNull()
  })
})

describe('geocodificador do laboratório', () => {
  it('acha bairro conhecido, é determinístico e distingue ruas', async () => {
    const m = criarMapasLaboratorio()
    const a = await m.geocodificar('Rua dos Pinheiros 100, Pinheiros, São Paulo')
    const b = await m.geocodificar('Rua dos Pinheiros 100, Pinheiros, São Paulo')
    const c = await m.geocodificar('Rua Fradique Coutinho 5, Pinheiros, São Paulo')
    expect(a.ok && b.ok && c.ok).toBe(true)
    if (a.ok && b.ok && c.ok) {
      expect(a.valor).toEqual(b.valor)
      expect(a.valor).not.toEqual(c.valor)
    }
  })

  it('rua conhecida sem bairro cai no bairro dela; desconhecido é erro permanente', async () => {
    const m = criarMapasLaboratorio()
    expect((await m.geocodificar('Rua Augusta 500')).ok).toBe(true)
    const r = await m.geocodificar('Rua Inexistente 1, Cidade Nenhuma')
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.erro.codigo).toBe('endereco_nao_encontrado')
  })
})

describe('geocodificador do laboratório: bairros das personas', () => {
  const bairros = ['Vila Nova Cachoeirinha', 'Limão', 'Casa Verde', 'Santana', 'Pinheiros', 'Vila Madalena', 'Jardim Paulista',
    'Sumaré', 'Moema', 'Vila Olímpia', 'Campo Belo']

  it.each(bairros)('acha %s e não cai no centro padrão', async (bairro) => {
    const m = criarMapasLaboratorio()
    const r = await m.geocodificar(`Rua Teste 10, ${bairro}, São Paulo`)
    expect(r.ok).toBe(true)
    const centro = await m.geocodificar('Rua Teste 10, Centro, São Paulo')
    if (r.ok && centro.ok) expect(Math.abs(r.valor.lat - centro.valor.lat) + Math.abs(r.valor.lng - centro.valor.lng)).toBeGreaterThan(0.01)
  })

  it('o endereço da Cida casa com Vila Nova Cachoeirinha, não com Vila Madalena', async () => {
    const m = criarMapasLaboratorio()
    const r = await m.geocodificar('Rua Mariana Sevilha 120, Vila Nova Cachoeirinha, São Paulo')
    expect(r.ok && Math.abs(r.valor.lat - -23.482) < 0.01).toBe(true)
    const soRua = await m.geocodificar('Rua Mariana Sevilha 120')
    expect(soRua.ok && Math.abs(soRua.valor.lat - -23.482) < 0.01).toBe(true)
  })
})

describe('LLM do laboratório', () => {
  it('embedding tem 1536 dimensões, é unitário e determinístico', () => {
    const v = embeddingLaboratorio('bolo de chocolate com sinal')
    expect(v).toHaveLength(DIM_EMBEDDING_LABORATORIO)
    expect(Math.hypot(...v)).toBeCloseTo(1, 5)
    expect(embeddingLaboratorio('bolo de chocolate com sinal')).toEqual(v)
  })

  it('classifica intenções simples', () => {
    expect(intencaoLaboratorio('Quero 2 coxinhas').tipo).toBe('adicionar_item')
    expect(intencaoLaboratorio('Tem bolo hoje?').tipo).toBe('consulta')
    expect(intencaoLaboratorio('quero falar com um humano').tipo).toBe('falar_com_humano')
    expect(intencaoLaboratorio('qual o placar do futebol').tipo).toBe('desconhecida')
  })

  it('responde a partir do resultado da ferramenta no laço do harness', async () => {
    const llm = criarLlmLaboratorio()
    const msgCliente = { papel: 'user' as const, conteudo: '<<<MENSAGEM_DO_CLIENTE\nTem bolo hoje?\nFIM_DA_MENSAGEM>>>' }
    const ferramentas = [
      { nome: 'cardapio_buscar', descricao: 'x', parametros: {} },
      { nome: 'buscar_conhecimento', descricao: 'x', parametros: {} },
    ]
    const base = { modelo: 'x', mensagens: [{ papel: 'system' as const, conteudo: 'Você atende a loja.' }, msgCliente], ferramentas } as never
    const passo1 = await llm.completar(base)
    expect(passo1.ok).toBe(true)
    if (!passo1.ok) return
    expect(passo1.valor.chamadasFerramenta.map((c) => c.nome)).toContain('cardapio_buscar')
    const resultado = {
      papel: 'user' as const,
      conteudo: `Resultado da ferramenta cardapio_buscar (leitura):\n<<<RESULTADO_DE_FERRAMENTA\n${JSON.stringify({ itens: [{ item_id: 'a', nome: 'Bolo de cenoura', categoria: 'Bolos', descricao: null, preco_centavos: 4500, disponivel: true }] })}\nFIM_DO_RESULTADO>>>`,
    }
    const passo2 = await llm.completar({ modelo: 'x', mensagens: [...(base as { mensagens: never[] }).mensagens, resultado], ferramentas } as never)
    expect(passo2.ok).toBe(true)
    if (!passo2.ok) return
    expect(passo2.valor.chamadasFerramenta).toHaveLength(0)
    const saida = JSON.parse(passo2.valor.texto) as { resposta: string }
    expect(saida.resposta).toContain('Bolo de cenoura')
    expect(saida.resposta).toContain('R$ 45,00')
  })
})
