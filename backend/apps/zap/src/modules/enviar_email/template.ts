// Renderizacao dos templates de e-mail EM CODIGO (o zap e so o transporte). Linguagem neutra quanto
// a genero, sem travessao, sem emoji. Uma chave por ora: boas-vindas de acesso liberado.
import type { EmailParaEnviar } from './cliente_resend'

/** Templates conhecidos. Um payload desconhecido cai como permanente no drainer. */
export type TemplateEmail = 'boas_vindas' | 'estoque_minimo'

export function renderizar(
  template: string,
  para: string,
  payload: unknown,
): EmailParaEnviar | null {
  if (template === 'boas_vindas') return boasVindas(para)
  if (template === 'estoque_minimo') return estoqueMinimo(para, payload)
  return null
}

function texto(v: unknown, padrao: string): string {
  return typeof v === 'string' && v.trim() !== '' ? v.trim() : padrao
}

function numero(v: unknown): string {
  const n = typeof v === 'number' ? v : Number(v)
  return Number.isFinite(n) ? String(Number(n.toFixed(3))).replace('.', ',') : '0'
}

// Aviso ao dono: um insumo chegou ao mínimo (migration 0138). O payload só leva nome, unidade e
// quantidades, sem dado de cliente.
function estoqueMinimo(para: string, payload: unknown): EmailParaEnviar {
  const p = (payload ?? {}) as Record<string, unknown>
  const insumo = texto(p.insumo, 'Um insumo')
  const unidade = texto(p.unidade, '')
  const loja = texto(p.loja, 'sua loja')
  const un = unidade ? ` ${unidade}` : ''
  const corpo = [
    'Olá,',
    '',
    `O insumo ${insumo} chegou ao mínimo na loja ${loja}.`,
    `Saldo agora: ${numero(p.quantidade_atual)}${un}. Mínimo definido: ${numero(p.quantidade_minima)}${un}.`,
    '',
    'Hora de repor. Depois da compra, lance a entrada na tela Estoque do Whaviso.',
    '',
    'Equipe Whaviso',
  ].join('\n')
  return { para, assunto: `Estoque no mínimo: ${insumo}`, texto: corpo }
}

function boasVindas(para: string): EmailParaEnviar {
  const texto = [
    'Olá,',
    '',
    'Seu acesso ao Whaviso foi liberado. Já dá para entrar e criar a sua conta para',
    'começar a automatizar o atendimento do seu restaurante pelo WhatsApp.',
    '',
    'Acesse o Whaviso com o mesmo e-mail que recebeu esta mensagem.',
    '',
    'Se precisar de ajuda, basta responder este e-mail.',
    '',
    'Equipe Whaviso',
  ].join('\n')
  return { para, assunto: 'Seu acesso ao Whaviso foi liberado', texto }
}
