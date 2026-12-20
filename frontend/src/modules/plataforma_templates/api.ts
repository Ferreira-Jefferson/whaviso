// Camada de dados do console de templates de campanha (operador Whaviso). Rotas sem x-loja-id
// (`semLoja: true`). Raiz de cache ['plataforma_templates'].
//   GET   /v1/plataforma-templates         lista os templates de campanha (todas as lojas e o padrao)
//   POST  /v1/plataforma-templates         cadastra o template que a Meta aprovou
//   PATCH /v1/plataforma-templates/:id     muda o status na Meta ou ativa e desativa
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/shared/api_client'
import {
  PlataformaTemplateDTO,
  PlataformaTemplateLista,
  type PlataformaTemplateNovo,
  type PlataformaTemplatePatch,
} from '@/shared/contracts/_generated/plataforma_templates'

export type { PlataformaTemplateDTO, PlataformaTemplateNovo, PlataformaTemplatePatch }

export const RAIZ = 'plataforma_templates'

export function useTemplatesConsole() {
  return useQuery({
    queryKey: [RAIZ, 'lista'],
    queryFn: ({ signal }) =>
      apiClient.get<PlataformaTemplateLista>('/plataforma-templates', {
        schema: PlataformaTemplateLista,
        signal,
        semLoja: true,
      }),
  })
}

// Sem `loja_id`: o api_client barra a chave no corpo; a api assume o padrão da plataforma.
export function useCadastrarTemplate() {
  const qc = useQueryClient()
  return useMutation<PlataformaTemplateDTO, Error, Omit<PlataformaTemplateNovo, 'loja_id'>>({
    mutationFn: (body) =>
      apiClient.post<PlataformaTemplateDTO>('/plataforma-templates', {
        body,
        schema: PlataformaTemplateDTO,
        semLoja: true,
      }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: [RAIZ] }),
  })
}

export function useMudarTemplate() {
  const qc = useQueryClient()
  return useMutation<PlataformaTemplateDTO, Error, { id: string; patch: PlataformaTemplatePatch }>({
    mutationFn: ({ id, patch }) =>
      apiClient.patch<PlataformaTemplateDTO>(`/plataforma-templates/${id}`, {
        body: patch,
        schema: PlataformaTemplateDTO,
        semLoja: true,
      }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: [RAIZ] }),
  })
}
