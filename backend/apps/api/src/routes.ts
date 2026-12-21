// Registry de modulos: 1 linha por feature. Deletar uma feature = rm -rf + 1 linha aqui.
// Cada modulo API-* adiciona UMA linha em MODULOS:
//   { prefixo: 'pedidos', plugin: pedidosRoutes },   // vira /v1/pedidos/*
// Auth/escopo sao opt-in por rota (ver AGENTS.md): config.acesso + preHandler.
import type { FastifyPluginAsync } from 'fastify'
import { contaRoutes } from './modules/conta'
import { cepRoutes } from './modules/cep'
import { lojasRoutes } from './modules/lojas'
import { numerosRoutes } from './modules/numeros_whatsapp'
import { cardapioRoutes } from './modules/cardapio'
import { clientesRoutes } from './modules/clientes'
import { conversasRoutes } from './modules/conversas'
import { pedidosRoutes } from './modules/pedidos'
import { estoqueItensRoutes } from './modules/estoque_itens'
import { disponibilidadeRoutes } from './modules/disponibilidade'
import { pessoasRoutes } from './modules/pessoas'
import { motoboysContaRoutes } from './modules/motoboys_conta'
import { estoqueInsumosRoutes } from './modules/estoque_insumos'
import { fichaTecnicaRoutes } from './modules/ficha_tecnica'
import { caixaRoutes } from './modules/caixa'
import { salaoRoutes } from './modules/salao'
import { zonasEntregaRoutes } from './modules/zonas_entrega'
import { pagamentosRoutes } from './modules/pagamentos'
import { dashboardRoutes } from './modules/dashboard'
import { crmRoutes } from './modules/crm'
import { configuracoesLlmRoutes } from './modules/configuracoes_llm'
import { plataformaUsuariosRoutes } from './modules/plataforma_usuarios'
import { plataformaNumerosRoutes } from './modules/plataforma_numeros'
import { cobrancaRoutes } from './modules/plataforma_cobranca'
import { plataformaFunilRoutes } from './modules/plataforma_funil'
import { plataformaLgpdRoutes } from './modules/plataforma_lgpd'
import { plataformaPainelRoutes } from './modules/plataforma_painel'
import { plataformaEvalsRoutes } from './modules/plataforma_evals'
import { plataformaTemplatesRoutes } from './modules/plataforma_templates'
import { despachoRoutes } from './modules/despacho'
import { avaliacoesRoutes } from './modules/avaliacoes'
import { campanhasRoutes } from './modules/campanhas'
import { cardapioImportacaoRoutes } from './modules/cardapio_importacao'
import { conhecimentoRoutes } from './modules/conhecimento'
import { onboardingRoutes } from './modules/onboarding'
import { agendamentoRoutes } from './modules/agendamento'
import { promocoesRoutes } from './modules/promocoes'
import { fidelidadeRoutes } from './modules/fidelidade'
import { relatoriosRoutes } from './modules/relatorios'
import { custosRoutes } from './modules/custos'
import { contasPagarRoutes } from './modules/contas_pagar'
import { roteirizacaoRoutes } from './modules/roteirizacao'
import { fluxoRoutes } from './modules/fluxo'
import { canaisRoutes } from './modules/canais'
import { fiscalRoutes } from './modules/fiscal'
import { chavesApiRoutes } from './modules/chaves_api'
import { acessosRoutes } from './modules/acessos'
import { acessosLoginRoutes } from './modules/acessos_login'
import { credenciaisPlataformaRoutes } from './modules/credenciais_plataforma'
import { suporteRoutes, plataformaSuporteRoutes } from './modules/suporte'

export interface ModuloRota {
  /** Segmento unico, minusculo (ex.: 'pedidos'); a rota final e /v1/<prefixo>/... */
  prefixo: string
  plugin: FastifyPluginAsync
}

export const MODULOS: ModuloRota[] = [
  // Onda 1 (nucleo do pedido). API-* registram aqui, 1 linha cada.
  { prefixo: 'conta', plugin: contaRoutes },
  { prefixo: 'lojas', plugin: lojasRoutes },
  { prefixo: 'cep', plugin: cepRoutes },
  { prefixo: 'numeros', plugin: numerosRoutes },
  { prefixo: 'cardapio', plugin: cardapioRoutes },
  { prefixo: 'clientes', plugin: clientesRoutes },
  { prefixo: 'conversas', plugin: conversasRoutes },
  { prefixo: 'pedidos', plugin: pedidosRoutes },
  // Onda 2 (gestao do restaurante). Um prefixo por modulo.
  { prefixo: 'estoque-itens', plugin: estoqueItensRoutes },
  { prefixo: 'disponibilidade', plugin: disponibilidadeRoutes },
  { prefixo: 'pessoas', plugin: pessoasRoutes },
  { prefixo: 'motoboys-conta', plugin: motoboysContaRoutes },
  { prefixo: 'estoque-insumos', plugin: estoqueInsumosRoutes },
  { prefixo: 'ficha-tecnica', plugin: fichaTecnicaRoutes },
  { prefixo: 'caixa', plugin: caixaRoutes },
  { prefixo: 'salao', plugin: salaoRoutes },
  // Onda 3 (entrega) e Onda 4 (negocio/plataforma). Um prefixo por modulo.
  { prefixo: 'zonas', plugin: zonasEntregaRoutes },
  { prefixo: 'pagamentos', plugin: pagamentosRoutes },
  { prefixo: 'dashboard', plugin: dashboardRoutes },
  { prefixo: 'crm', plugin: crmRoutes },
  { prefixo: 'llm', plugin: configuracoesLlmRoutes },
  { prefixo: 'plataforma-usuarios', plugin: plataformaUsuariosRoutes },
  { prefixo: 'plataforma-numeros', plugin: plataformaNumerosRoutes },
  { prefixo: 'plataforma-cobranca', plugin: cobrancaRoutes },
  { prefixo: 'plataforma-funil', plugin: plataformaFunilRoutes },
  { prefixo: 'plataforma-lgpd', plugin: plataformaLgpdRoutes },
  { prefixo: 'plataforma-painel', plugin: plataformaPainelRoutes },
  { prefixo: 'plataforma-evals', plugin: plataformaEvalsRoutes },
  { prefixo: 'plataforma-templates', plugin: plataformaTemplatesRoutes },
  { prefixo: 'despacho', plugin: despachoRoutes },
  { prefixo: 'avaliacoes', plugin: avaliacoesRoutes },
  { prefixo: 'campanhas', plugin: campanhasRoutes },
  { prefixo: 'cardapio-importacao', plugin: cardapioImportacaoRoutes },
  { prefixo: 'conhecimento', plugin: conhecimentoRoutes },
  // Onda 3/4/5: entrega avancada, retencao, plataforma e builder.
  { prefixo: 'onboarding', plugin: onboardingRoutes },
  { prefixo: 'agendamento', plugin: agendamentoRoutes },
  { prefixo: 'promocoes', plugin: promocoesRoutes },
  { prefixo: 'fidelidade', plugin: fidelidadeRoutes },
  { prefixo: 'relatorios', plugin: relatoriosRoutes },
  { prefixo: 'custos', plugin: custosRoutes },
  { prefixo: 'contas-pagar', plugin: contasPagarRoutes },
  { prefixo: 'roteirizacao', plugin: roteirizacaoRoutes },
  { prefixo: 'fluxo', plugin: fluxoRoutes },
  { prefixo: 'canais', plugin: canaisRoutes },
  { prefixo: 'fiscal', plugin: fiscalRoutes },
  { prefixo: 'chaves-api', plugin: chavesApiRoutes },
  { prefixo: 'acessos', plugin: acessosRoutes },
  { prefixo: 'acessos-login', plugin: acessosLoginRoutes },
  { prefixo: 'credenciais-plataforma', plugin: credenciaisPlataformaRoutes },
  { prefixo: 'suporte', plugin: suporteRoutes },
  { prefixo: 'plataforma-suporte', plugin: plataformaSuporteRoutes },
]

const PREFIXO_VALIDO = /^[a-z][a-z0-9_-]*$/

/** Falha no boot se houver prefixo malformado ou duplicado. */
export function validarRegistry(modulos: readonly ModuloRota[]): void {
  const vistos = new Set<string>()
  for (const m of modulos) {
    if (!PREFIXO_VALIDO.test(m.prefixo)) throw new Error(`prefixo de módulo inválido: "${m.prefixo}"`)
    if (vistos.has(m.prefixo)) throw new Error(`prefixo de módulo duplicado: "${m.prefixo}"`)
    vistos.add(m.prefixo)
  }
}

/** Plugin que monta o registry sob /v1. `modulos` injetavel para testes. */
export function registrarModulos(modulos: readonly ModuloRota[] = MODULOS): FastifyPluginAsync {
  validarRegistry(modulos)
  return async (app) => {
    for (const m of modulos) {
      await app.register(m.plugin, { prefix: `/${m.prefixo}` })
    }
  }
}
