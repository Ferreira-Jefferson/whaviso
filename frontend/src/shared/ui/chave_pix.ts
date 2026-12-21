// Tipo da chave Pix a partir do texto digitado, sem o dono escolher o tipo. Regra determinística:
// @ é e-mail, UUID é aleatória, 14 dígitos é CNPJ, +55 ou 12 a 13 dígitos é telefone.
// Com 11 dígitos, o dígito verificador separa: CPF inválido só pode ser celular; CPF válido pode ser
// os dois, e então a tela pergunta. A api continua validando o tipo contra a chave.
import { detectarTipoChavePix } from '../contracts'
import type { TipoChavePix } from '../contracts'

export interface InferenciaChavePix {
  /** Tipo certo, ou null quando falta texto, não reconhece ou está ambíguo. */
  tipo: TipoChavePix | null
  /** Texto a enviar: celular sem país vira +55... para o Pix reconhecer. */
  chave: string
  /** Verdadeiro só quando os 11 dígitos servem como CPF e como celular. */
  ambigua: boolean
}

const CPF_COM_PONTUACAO = /^\d{3}\.\d{3}\.\d{3}-\d{2}$/
const CELULAR_COM_PONTUACAO = /^\(\d{2}\)\s?\d/

/** `escolha` resolve a ambiguidade (CPF ou telefone) quando o dono respondeu a pergunta. */
export function inferirChavePix(bruto: string, escolha: TipoChavePix | '' = ''): InferenciaChavePix {
  const v = bruto.trim()
  const digitos = v.replace(/\D/g, '')
  const vazio = { tipo: null, chave: v, ambigua: false } as const
  if (!v) return vazio

  const celularSemPais = (d: string): InferenciaChavePix => ({ tipo: 'telefone', chave: `+55${d}`, ambigua: false })

  if (digitos.length === 11 && !v.includes('@') && !v.startsWith('+')) {
    if (CPF_COM_PONTUACAO.test(v)) return { tipo: 'cpf', chave: v, ambigua: false }
    if (CELULAR_COM_PONTUACAO.test(v)) return celularSemPais(digitos)
    if (detectarTipoChavePix(digitos) !== 'cpf') return celularSemPais(digitos)
    if (escolha === 'cpf') return { tipo: 'cpf', chave: v, ambigua: false }
    if (escolha === 'telefone') return celularSemPais(digitos)
    return { tipo: null, chave: v, ambigua: true }
  }
  // Fixo ou celular de 10 dígitos com DDD, sem país.
  if (digitos.length === 10 && !v.includes('@') && !v.startsWith('+')) return celularSemPais(digitos)

  return { tipo: detectarTipoChavePix(v), chave: v, ambigua: false }
}
