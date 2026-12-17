import { describe, it, expect } from 'vitest'
import { criarCripto, ErroCifra } from './cripto'
import { criarMetaOnboardingHttp, ErroDescoberta, ErroMeta, redirectUriAceito } from './meta_onboarding'

// MASTER_KEY de teste (min 32 chars), injetada sem env.
const MK = 'master-key-de-teste-numeros-0123456789-ab'
const MK2 = 'outra-master-key-de-teste-numeros-fedcba-9'

describe('cripto AES-256-GCM do token (adaptador do kernel @whaviso/shared/cifra)', () => {
  it('round trip: decifra (string) o que cifrou', () => {
    const c = criarCripto(MK)
    const claro = 'EAAG...token-de-negocio-da-meta'
    const cifrado = c.cifrar(claro)
    expect(Buffer.isBuffer(cifrado)).toBe(true)
    expect(c.decifrar(cifrado)).toBe(claro)
  })

  it('PROVA api->zap: outra instancia com a MESMA MASTER_KEY decifra o token', () => {
    const api = criarCripto(MK)
    const zap = criarCripto(MK)
    const cifrado = api.cifrar('EAAG...token')
    expect(zap.decifrar(cifrado)).toBe('EAAG...token')
  })

  it('o cifrado NAO contem o texto claro (cifrado em repouso)', () => {
    const c = criarCripto(MK)
    const claro = 'TOKEN_SUPER_SECRETO_123'
    const cifrado = c.cifrar(claro)
    expect(cifrado.toString('utf8')).not.toContain(claro)
    expect(cifrado.toString('latin1')).not.toContain(claro)
  })

  it('nonce aleatorio: duas cifragens do mesmo claro diferem', () => {
    const c = criarCripto(MK)
    expect(c.cifrar('igual').equals(c.cifrar('igual'))).toBe(false)
  })

  it('adulteracao (tag invalida) falha ao decifrar', () => {
    const c = criarCripto(MK)
    const cifrado = c.cifrar('intacto')
    const ultimo = cifrado.length - 1
    cifrado[ultimo] = cifrado[ultimo]! ^ 0xff // corrompe o ultimo byte do ciphertext
    expect(() => c.decifrar(cifrado)).toThrow(ErroCifra)
  })

  it('MASTER_KEY errada falha ao decifrar', () => {
    const cifrado = criarCripto(MK).cifrar('segredo')
    expect(() => criarCripto(MK2).decifrar(cifrado)).toThrow(ErroCifra)
  })

  it('cifrado malformado / versao desconhecida falha', () => {
    const c = criarCripto(MK)
    expect(() => c.decifrar(Buffer.from([0x02, 1, 2, 3]))).toThrow(ErroCifra)
    expect(() => c.decifrar(Buffer.alloc(4))).toThrow(ErroCifra)
  })

  it('MASTER_KEY curta e rejeitada', () => {
    expect(() => criarCripto('curta')).toThrow(ErroCifra)
  })
})

describe('porta Meta: host allowlist e sem redirect (SEC-070)', () => {
  it('sempre chama graph.facebook.com com redirect:error', async () => {
    let urlVista: URL | string | undefined
    let opcoesVistas: RequestInit | undefined
    const fetchFn = (async (url: URL | string, opc?: RequestInit) => {
      urlVista = url
      opcoesVistas = opc
      return new Response(JSON.stringify({ access_token: 't' }), { status: 200 })
    }) as typeof fetch
    const porta = criarMetaOnboardingHttp({ appId: 'a', appSecret: 's', fetchFn })
    await porta.trocarCodigo('codigo-es')
    expect(new URL(String(urlVista)).host).toBe('graph.facebook.com')
    expect(opcoesVistas?.redirect).toBe('error')
  })

  it('redirect barrado (fetch lanca) vira ErroMeta, sem seguir p/ rede interna', async () => {
    // `redirect:'error'` faz o fetch real lancar; simulamos o mesmo comportamento.
    const fetchFn = (async () => {
      throw new TypeError('redirect to http://169.254.169.254 blocked')
    }) as typeof fetch
    const porta = criarMetaOnboardingHttp({ appId: 'a', appSecret: 's', fetchFn })
    await expect(porta.trocarCodigo('x')).rejects.toBeInstanceOf(ErroMeta)
  })

  it('resposta de erro (5xx) da Meta vira ErroMeta', async () => {
    const fetchFn = (async () => new Response('erro', { status: 500 })) as typeof fetch
    const porta = criarMetaOnboardingHttp({ appId: 'a', appSecret: 's', fetchFn })
    await expect(porta.trocarCodigo('x')).rejects.toBeInstanceOf(ErroMeta)
  })

  it('token ausente na resposta vira ErroMeta', async () => {
    const fetchFn = (async () => new Response(JSON.stringify({}), { status: 200 })) as typeof fetch
    const porta = criarMetaOnboardingHttp({ appId: 'a', appSecret: 's', fetchFn })
    await expect(porta.trocarCodigo('x')).rejects.toBeInstanceOf(ErroMeta)
  })
})

describe('porta Meta: motivo do erro da Meta chega em ErroMeta.detalhe', () => {
  it('lê message e códigos, e mascara trecho parecido com token', async () => {
    const corpo = { error: { message: 'Invalid code EAAGm0PX4ZCpsBAKabcdefghijklmnopqrstuvwxyz123', code: 100, error_subcode: 36009 } }
    const fetchFn = (async () => new Response(JSON.stringify(corpo), { status: 400 })) as typeof fetch
    const porta = criarMetaOnboardingHttp({ appId: 'a', appSecret: 's', fetchFn })
    const erro = await porta.trocarCodigo('x').catch((e: unknown) => e)
    expect(erro).toBeInstanceOf(ErroMeta)
    const detalhe = (erro as ErroMeta).detalhe ?? ''
    expect(detalhe).toContain('Invalid code')
    expect(detalhe).toContain('(código 100/36009)')
    expect(detalhe).not.toContain('EAAGm0PX4ZCps')
  })

  it('corpo sem JSON: detalhe é só o HTTP', async () => {
    const fetchFn = (async () => new Response('erro', { status: 500 })) as typeof fetch
    const porta = criarMetaOnboardingHttp({ appId: 'a', appSecret: 's', fetchFn })
    const erro = await porta.trocarCodigo('x').catch((e: unknown) => e)
    expect((erro as ErroMeta).detalhe).toBe('HTTP 500')
  })
})

describe('porta Meta: troca do code com erro 36008 (redirect_uri)', () => {
  const ARBITER = 'https://staticxx.facebook.com/x/connect/xd_arbiter/?version=46#cb=f1&domain=app.exemplo&origin=https%3A%2F%2Fapp.exemplo%2Ff2&relation=opener'

  it('envia primeiro o redirect_uri exato do popup, sem mudar nenhum byte', async () => {
    const vistos: Array<string | null> = []
    const fetchFn = (async (u: URL) => {
      vistos.push(u.searchParams.get('redirect_uri'))
      return new Response(JSON.stringify({ access_token: 'tok' }), { status: 200 })
    }) as unknown as typeof fetch
    const porta = criarMetaOnboardingHttp({ appId: 'a', appSecret: 's', fetchFn, redirectUri: 'https://app.exemplo' })
    expect(await porta.trocarCodigo('x', ARBITER)).toEqual({ token: 'tok' })
    expect(vistos).toEqual([ARBITER])
  })

  it('ignora redirect_uri fora da Meta e do app; cai para sem o parametro e a origem', async () => {
    const urls: string[] = []
    const fetchFn = (async (u: URL) => {
      urls.push(u.searchParams.has('redirect_uri') ? `ru=${u.searchParams.get('redirect_uri')}` : 'sem')
      if (u.searchParams.get('redirect_uri') === 'https://app.exemplo/') return new Response(JSON.stringify({ access_token: 'tok' }), { status: 200 })
      return new Response(JSON.stringify({ error: { message: 'redirect_uri', code: 100, error_subcode: 36008 } }), { status: 400 })
    }) as unknown as typeof fetch
    const porta = criarMetaOnboardingHttp({ appId: 'a', appSecret: 's', fetchFn, redirectUri: 'https://app.exemplo' })
    expect(await porta.trocarCodigo('x', 'https://evil.exemplo/cb')).toEqual({ token: 'tok' })
    expect(urls).toEqual(['sem', 'ru=https://app.exemplo/'])
  })

  it('redirectUriAceito: so https da Meta ou da origem do app', () => {
    expect(redirectUriAceito(ARBITER)).toBe(true)
    expect(redirectUriAceito('https://www.facebook.com/x')).toBe(true)
    expect(redirectUriAceito('https://app.exemplo/canais', 'https://app.exemplo')).toBe(true)
    expect(redirectUriAceito('http://staticxx.facebook.com/x')).toBe(false)
    expect(redirectUriAceito('https://facebook.com.evil.exemplo/x')).toBe(false)
    expect(redirectUriAceito('https://app.exemplo/canais')).toBe(false)
  })

  it('outro erro da Meta não repete', async () => {
    let n = 0
    const fetchFn = (async () => { n++; return new Response('{}', { status: 400 }) }) as unknown as typeof fetch
    const porta = criarMetaOnboardingHttp({ appId: 'a', appSecret: 's', fetchFn, redirectUri: 'https://app.exemplo' })
    await expect(porta.trocarCodigo('x')).rejects.toBeInstanceOf(ErroMeta)
    expect(n).toBe(1)
  })
})

describe('porta Meta: descoberta do numero pelo token (popup sem os IDs)', () => {
  /** fetch por caminho: `debug_token` devolve os escopos; `phone_numbers` devolve a lista. */
  function fetchDescoberta(
    wabas: string[],
    numeros: string[] | Record<string, string[]>,
  ): { fetchFn: typeof fetch; vistas: Array<{ caminho: string; auth: string }> } {
    const vistas: Array<{ caminho: string; auth: string }> = []
    const fetchFn = (async (url: URL | string, opc?: RequestInit) => {
      const u = new URL(String(url))
      vistas.push({ caminho: u.pathname, auth: String((opc?.headers as Record<string, string>)?.authorization ?? '') })
      if (u.pathname.endsWith('/debug_token')) {
        const corpo = { data: { granular_scopes: [{ scope: 'whatsapp_business_management', target_ids: wabas }, { scope: 'business_management' }] } }
        return new Response(JSON.stringify(corpo), { status: 200 })
      }
      const waba = decodeURIComponent(u.pathname.split('/').at(-2) ?? '')
      const lista = Array.isArray(numeros) ? numeros : (numeros[waba] ?? [])
      return new Response(JSON.stringify({ data: lista.map((id) => ({ id })) }), { status: 200 })
    }) as typeof fetch
    return { fetchFn, vistas }
  }

  it('uma WABA com um numero: devolve os dois IDs e autentica o debug_token com o token do app', async () => {
    const { fetchFn, vistas } = fetchDescoberta(['waba-1'], ['num-1'])
    const porta = criarMetaOnboardingHttp({ appId: 'app', appSecret: 'seg', fetchFn })
    await expect(porta.descobrirNumero?.('tok-usuario')).resolves.toEqual({ wabaId: 'waba-1', phoneNumberId: 'num-1' })
    expect(vistas[0]?.auth).toBe('Bearer app|seg')
    expect(vistas[1]?.caminho).toContain('/waba-1/phone_numbers')
    expect(vistas[1]?.auth).toBe('Bearer tok-usuario')
  })

  it('varias WABAs com um numero no total: devolve a WABA que tem o numero', async () => {
    const { fetchFn } = fetchDescoberta(['vazia', 'cheia'], { vazia: [], cheia: ['num-9'] })
    const porta = criarMetaOnboardingHttp({ appId: 'a', appSecret: 's', fetchFn })
    await expect(porta.descobrirNumero?.('t')).resolves.toEqual({ wabaId: 'cheia', phoneNumberId: 'num-9' })
  })

  it('nenhuma WABA, nenhum numero ou dois numeros no total: ErroDescoberta (nao chuta)', async () => {
    for (const [wabas, numeros] of [[['a', 'b'], ['n']], [[], ['n']], [['a'], ['n1', 'n2']], [['a'], []]] as const) {
      const { fetchFn } = fetchDescoberta([...wabas], [...numeros])
      const porta = criarMetaOnboardingHttp({ appId: 'a', appSecret: 's', fetchFn })
      await expect(porta.descobrirNumero?.('t')).rejects.toBeInstanceOf(ErroDescoberta)
    }
  })
})

describe('porta Meta: versao do Graph configuravel (e validada)', () => {
  /** fetch que so captura a URL e responde um token valido. */
  function fetchCapturaUrl(): { fetchFn: typeof fetch; urls: Array<URL | string> } {
    const urls: Array<URL | string> = []
    const fetchFn = (async (url: URL | string) => {
      urls.push(url)
      return new Response(JSON.stringify({ access_token: 't' }), { status: 200 })
    }) as typeof fetch
    return { fetchFn, urls }
  }

  it('a versao das opcoes entra no PATH da URL', async () => {
    const { fetchFn, urls } = fetchCapturaUrl()
    const porta = criarMetaOnboardingHttp({ appId: 'a', appSecret: 's', versao: 'v42.7', fetchFn })
    await porta.trocarCodigo('c')
    expect(new URL(String(urls[0])).pathname).toContain('/v42.7/')
  })

  it('sem versao, usa o DEFAULT v23.0', async () => {
    const { fetchFn, urls } = fetchCapturaUrl()
    const porta = criarMetaOnboardingHttp({ appId: 'a', appSecret: 's', fetchFn })
    await porta.trocarCodigo('c')
    expect(new URL(String(urls[0])).pathname).toContain('/v23.0/')
  })

  it('versao fora do formato e rejeitada na construcao (sem injecao de path)', () => {
    expect(() => criarMetaOnboardingHttp({ appId: 'a', appSecret: 's', versao: '../evil' })).toThrow(ErroMeta)
    expect(() => criarMetaOnboardingHttp({ appId: 'a', appSecret: 's', versao: 'v1' })).toThrow(ErroMeta)
  })
})

describe('porta Meta: passo register (opcional, gated por PIN)', () => {
  it('sem PIN: registrarNumero fica AUSENTE (passo pulado)', () => {
    const porta = criarMetaOnboardingHttp({ appId: 'a', appSecret: 's' })
    expect(porta.registrarNumero).toBeUndefined()
  })

  it('PIN fora do formato (6 digitos) e rejeitado na construcao', () => {
    expect(() => criarMetaOnboardingHttp({ appId: 'a', appSecret: 's', registerPin: '12' })).toThrow(ErroMeta)
    expect(() => criarMetaOnboardingHttp({ appId: 'a', appSecret: 's', registerPin: 'abcdef' })).toThrow(ErroMeta)
  })

  it('com PIN valido: POST /<phone>/register no host fixo, body e Bearer corretos (SEC-070)', async () => {
    let urlVista: URL | string | undefined
    let opc: RequestInit | undefined
    const fetchFn = (async (url: URL | string, o?: RequestInit) => {
      urlVista = url
      opc = o
      return new Response('{}', { status: 200 })
    }) as typeof fetch
    const porta = criarMetaOnboardingHttp({ appId: 'a', appSecret: 's', registerPin: '123456', fetchFn })
    expect(porta.registrarNumero).toBeDefined()
    await porta.registrarNumero!('TOKEN_X', 'PN1')
    const u = new URL(String(urlVista))
    expect(u.host).toBe('graph.facebook.com')
    expect(u.pathname).toContain('/PN1/register')
    expect(opc?.method).toBe('POST')
    expect(opc?.redirect).toBe('error')
    expect((opc?.headers as Record<string, string>).authorization).toBe('Bearer TOKEN_X')
    expect(JSON.parse(String(opc?.body))).toEqual({ messaging_product: 'whatsapp', pin: '123456' })
  })

  it('register com 4xx vira ErroMeta (o service e quem engole; aqui a porta so sinaliza)', async () => {
    const fetchFn = (async () => new Response('bad', { status: 400 })) as typeof fetch
    const porta = criarMetaOnboardingHttp({ appId: 'a', appSecret: 's', registerPin: '123456', fetchFn })
    await expect(porta.registrarNumero!('t', 'PN')).rejects.toBeInstanceOf(ErroMeta)
  })
})
