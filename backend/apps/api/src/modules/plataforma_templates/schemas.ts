// Contratos de borda do modulo plataforma_templates. Fonte unica: contracts/plataforma_templates.
import { z } from 'zod'

export {
  PlataformaTemplateNovo,
  PlataformaTemplatePatch,
  PlataformaTemplateDTO,
  PlataformaTemplateLista,
} from '@whaviso/shared/contracts'

export const IdParams = z.strictObject({ id: z.uuid() })
