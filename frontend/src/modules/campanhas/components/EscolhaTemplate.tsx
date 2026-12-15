// Escolha do template da campanha pelo nome, numa lista (sem digitar chave).
// Mostra a previa do texto e avisa quando a Meta ainda nao aprovou. Quem aprova o texto e a Meta:
// a tela nao deixa escrever a mensagem livre porque campanha so sai por template aprovado.
import { Banner, Field, Select } from '@/shared/ui'
import { useTemplates, type CampanhaTemplate } from '../api'

interface Props {
  value: string
  onChange: (chave: string) => void
  erro?: string
  /** Chamado com o template escolhido (null ao limpar), para o pai pre-preencher as variaveis. */
  aoEscolher?: (t: CampanhaTemplate | null) => void
}

export function EscolhaTemplate({ value, onChange, erro, aoEscolher }: Props) {
  const consulta = useTemplates()
  const lista = consulta.data ?? []
  const escolhido = lista.find((t) => t.chave === value) ?? null

  return (
    <div className="flex flex-col gap-2">
      <Field
        label="Mensagem (template)"
        erro={erro}
        dica="Opcional agora: você pode salvar o rascunho e escolher depois. O WhatsApp só envia campanha com mensagem aprovada pela Meta."
      >
        <Select
          ariaLabel="Mensagem (template)"
          value={value}
          onChange={(chave) => {
            onChange(chave)
            aoEscolher?.(lista.find((t) => t.chave === chave) ?? null)
          }}
          invalido={Boolean(erro)}
          disabled={consulta.isPending}
          options={[
            {
              value: '',
              label: consulta.isPending ? 'Carregando...' : lista.length === 0 ? 'Nenhuma mensagem cadastrada' : 'Escolha uma mensagem',
            },
            ...lista.map((t) => ({ value: t.chave, label: t.aprovado ? t.nome : `${t.nome} (aguardando a Meta)` })),
          ]}
        />
      </Field>
      {consulta.isError && <p role="alert" className="text-xs text-barro">Não foi possível carregar as mensagens.</p>}
      {!consulta.isPending && lista.length === 0 && (
        <p className="text-xs text-tinta-2">
          Ainda não há mensagem de divulgação cadastrada. Você pode salvar o rascunho agora e escolher a mensagem depois.
        </p>
      )}
      {escolhido && (
        <div className="rounded-input border border-linha bg-papel-2 px-3 py-2.5">
          <p className="text-xs font-medium text-tinta-2">Prévia do texto</p>
          <p className="mt-1 whitespace-pre-line break-words text-sm text-tinta">{escolhido.texto}</p>
        </div>
      )}
      {escolhido && !escolhido.aprovado && (
        <Banner tom="info">Esta mensagem ainda não foi aprovada pela Meta. Dá para salvar o rascunho, mas o disparo só libera depois da aprovação.</Banner>
      )}
    </div>
  )
}
