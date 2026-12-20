// cida-r11-001: a opção posta no grupo errado muda de grupo (sem DELETE).
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { chamar, encerrar, montarMundo, online, type Mundo } from './test/apoio'

const d = online ? describe : describe.skip
if (!online) console.warn('[cardapio/mover_opcao] banco inacessivel: integracao PULADA.')

d('cardapio: mover opção de grupo', () => {
  let m: Mundo
  beforeAll(async () => {
    m = await montarMundo()
  })
  afterAll(async () => {
    await encerrar(m)
  })

  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- corpo JSON livre nos testes
  async function grupo(nome: string, extra: Record<string, unknown> = {}): Promise<any> {
    const r = await chamar(m, m.dono, m.lojaA, 'POST', '/grupos', {
      nome,
      tipo: 'customizado',
      opcoes: [{ nome: `${nome} 1` }, { nome: `${nome} 2` }],
      ...extra,
    })
    expect(r.status, JSON.stringify(r.corpo)).toBe(201)
    return r.corpo
  }

  it('move a opção para outro grupo, no fim da lista e sem padrão', async () => {
    const origem = await grupo('Mistura do dia', { obrigatorio: true })
    const destino = await grupo('Adicionais')
    const ovo = await chamar(m, m.dono, m.lojaA, 'POST', `/grupos/${origem.id}/opcoes`, { nome: 'Ovo frito', preco_centavos: 300 })
    expect(ovo.status).toBe(201)
    const r = await chamar(m, m.dono, m.lojaA, 'POST', `/opcoes/${ovo.corpo.id}/mover`, { grupo_id: destino.id })
    expect(r.status, JSON.stringify(r.corpo)).toBe(200)
    expect(r.corpo.grupo_id).toBe(destino.id)
    const lista = await chamar(m, m.dono, m.lojaA, 'GET', '/grupos')
    const g = lista.corpo.grupos
    const nomesOrigem = g.find((x: { id: string }) => x.id === origem.id).opcoes.map((o: { nome: string }) => o.nome)
    const nomesDestino = g.find((x: { id: string }) => x.id === destino.id).opcoes.map((o: { nome: string }) => o.nome)
    expect(nomesOrigem).not.toContain('Ovo frito')
    expect(nomesDestino.at(-1)).toBe('Ovo frito')
  })

  it('recusa o mesmo grupo, grupo de outra loja e grupo arquivado', async () => {
    const a = await grupo('A')
    const b = await grupo('B')
    const op = a.opcoes[0].id
    expect((await chamar(m, m.dono, m.lojaA, 'POST', `/opcoes/${op}/mover`, { grupo_id: a.id })).status).toBe(422)
    const alheio = await chamar(m, m.donoB, m.lojaB, 'POST', '/grupos', { nome: 'Alheio', tipo: 'customizado', opcoes: [{ nome: 'x' }, { nome: 'y' }] })
    expect((await chamar(m, m.dono, m.lojaA, 'POST', `/opcoes/${op}/mover`, { grupo_id: alheio.corpo.id })).status).toBe(404)
    await chamar(m, m.dono, m.lojaA, 'POST', `/grupos/${b.id}/arquivar`)
    expect((await chamar(m, m.dono, m.lojaA, 'POST', `/opcoes/${op}/mover`, { grupo_id: b.id })).status).toBe(404)
  })

  it('o atendente não move', async () => {
    const a = await grupo('C')
    const b = await grupo('D')
    const r = await chamar(m, m.atendente, m.lojaA, 'POST', `/opcoes/${a.opcoes[0].id}/mover`, { grupo_id: b.id })
    expect(r.status).toBe(403)
  })
})
