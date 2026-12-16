// A loja escolhe como a entrega é cobrada quando tem zona por bairro e zona por raio ou polígono.
// Sem as duas, a escolha não muda nada e a tela não mostra o seletor. O padrão é o bairro.
import { Card, SegmentedControl, useToast } from '@/shared/ui'
import { mensagemDeErro } from '@/shared/api_client'
import { temBairroEArea } from './estados'
import { useCobrancaZonas, useDefinirCobrancaZonas, type ModoCobranca, type Zona } from './api'

const EXPLICACAO: Record<ModoCobranca, string> = {
  bairro:
    'O cliente paga a taxa da zona do bairro dele. Se o bairro não estiver cadastrado, vale a zona por raio ou polígono que cobre o endereço.',
  distancia:
    'O cliente paga a taxa da zona por raio ou polígono que cobre o endereço. Se nenhuma cobrir, vale a zona do bairro.',
}

export function CobrancaZona({ zonas }: { zonas: ReadonlyArray<Zona> }) {
  const atual = useCobrancaZonas()
  const definir = useDefinirCobrancaZonas()
  const { mostrarToast } = useToast()
  if (!temBairroEArea(zonas) || !atual.data) return null
  const modo = atual.data.modo
  return (
    <Card className="flex flex-col gap-2">
      <h4 className="text-sm font-semibold text-tinta">Como cobrar a entrega</h4>
      <p className="text-sm text-tinta-2">Você tem zonas por bairro e zonas por raio ou polígono. Escolha qual vale primeiro.</p>
      <SegmentedControl<ModoCobranca>
        ariaLabel="Como cobrar a entrega"
        value={modo}
        onChange={(novo) => {
          if (novo === modo || definir.isPending) return
          definir.mutate(novo, {
            onSuccess: () => mostrarToast('Cobrança da entrega atualizada.', { tom: 'sucesso' }),
            onError: (e) => mostrarToast(mensagemDeErro(e, 'mudar a cobrança da entrega'), { tom: 'erro' }),
          })
        }}
        options={[
          { value: 'bairro', label: 'Cobrar pelo bairro' },
          { value: 'distancia', label: 'Cobrar pela distância' },
        ]}
      />
      <p className="text-xs text-tinta-2">{EXPLICACAO[modo]}</p>
    </Card>
  )
}
