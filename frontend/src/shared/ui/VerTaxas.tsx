// "Ver taxas": abre a lista de zonas e taxas de entrega da loja, só para leitura. Serve a quem lança
// pedido e precisa dizer a taxa ao cliente sem sair da tela (tema 32). Não busca dado: recebe as zonas.
import { useState } from 'react'
import { formatarCentavos } from '../format'
import { Dialog } from './Dialog'

export interface ZonaParaTaxa {
  id: string
  nome: string
  taxa_cliente_centavos: number
  frete_gratis_acima_centavos: number | null
  pedido_minimo_centavos: number | null
  ativo: boolean
}

/**
 * @peca VerTaxas
 * @use Ver as taxas de entrega da loja ao lançar um pedido.
 * @nao Editar zonas: telas do módulo de despacho ou da loja.
 * @exemplo <VerTaxas zonas={zonas} />
 */
export function VerTaxas({ zonas, rotulo = 'Ver taxas' }: { zonas: ReadonlyArray<ZonaParaTaxa> | undefined; rotulo?: string }) {
  const [aberto, setAberto] = useState(false)
  const ativas = (zonas ?? []).filter((z) => z.ativo).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
  if (ativas.length === 0) return null
  return (
    <>
      <button
        type="button"
        onClick={() => setAberto(true)}
        className="text-sm font-medium text-tinta underline underline-offset-2 pointer-coarse:-my-3 pointer-coarse:py-3"
      >
        {rotulo}
      </button>
      {aberto && (
        <Dialog aberto onFechar={() => setAberto(false)} titulo="Taxas de entrega" className="max-h-[80vh] max-w-md overflow-y-auto">
          <ul className="flex flex-col divide-y divide-linha text-left text-sm" aria-label="Taxas de entrega">
            {ativas.map((z) => (
              <li key={z.id} className="flex flex-col gap-0.5 py-2">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="font-medium text-tinta">{z.nome}</span>
                  <span className="tabular font-medium text-tinta">{formatarCentavos(z.taxa_cliente_centavos)}</span>
                </span>
                {z.pedido_minimo_centavos ? (
                  <span className="text-xs text-tinta-2">Pedido mínimo de {formatarCentavos(z.pedido_minimo_centavos)}</span>
                ) : null}
                {z.frete_gratis_acima_centavos ? (
                  <span className="text-xs text-tinta-2">Entrega grátis acima de {formatarCentavos(z.frete_gratis_acima_centavos)}</span>
                ) : null}
              </li>
            ))}
          </ul>
        </Dialog>
      )}
    </>
  )
}
