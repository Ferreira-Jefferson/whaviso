// Contrato de /plataforma-painel/saude escrito a mão neste módulo: acrescenta o id da conta no
// cadastro incompleto e os alertas de número pausado e trial perto de vencer. Espelha
// `PainelSaude` da api (backend/packages/shared/src/contracts/plataforma_painel.ts).
import { z } from 'zod'
import {
  PainelContaInadimplente,
  PainelLojaAlerta,
  PainelLojaCadastro as CadastroBase,
} from '@/shared/contracts/_generated/plataforma_painel'
import { estadoNumero as EstadoNumero } from '@/shared/contracts/_generated/numero_estado'
import { DataHoraIso } from '@/shared/contracts/_generated/primitivos'

const Contagem = z.number().int().nonnegative()

export const PainelLojaCadastro = CadastroBase.extend({ conta_id: z.uuid() })

export const PainelNumeroProblema = z.strictObject({
  loja_id: z.uuid(),
  loja_nome: z.string(),
  conta_id: z.uuid(),
  conta_nome: z.string(),
  status: z.enum(['pausado']),
  estado: EstadoNumero,
})

export const PainelTrialVencendo = z.strictObject({
  conta_id: z.uuid(),
  conta_nome: z.string(),
  trial_ate: DataHoraIso,
})

export const PainelAlerta = z.strictObject({
  chave: z.enum(['lojas_paradas', 'inadimplentes', 'falhas_envio', 'cadastro_incompleto', 'numeros_com_problema', 'trials_vencendo']),
  titulo: z.string(),
  quantidade: z.number().int().positive(),
})

export const PainelSaude = z.strictObject({
  calculado_em: DataHoraIso,
  dias_parada: Contagem,
  lojas_paradas: z.array(PainelLojaAlerta),
  inadimplentes: z.array(PainelContaInadimplente),
  falhas_envio: z.array(PainelLojaAlerta),
  cadastro_incompleto: z.array(PainelLojaCadastro),
  numeros_com_problema: z.array(PainelNumeroProblema),
  dias_trial_vencendo: Contagem,
  trials_vencendo: z.array(PainelTrialVencendo),
  alertas: z.array(PainelAlerta),
})
export type PainelSaude = z.infer<typeof PainelSaude>
