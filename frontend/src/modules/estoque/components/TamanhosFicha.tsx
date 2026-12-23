// Custo e lucro por tamanho (opção) do item. O dono diz quanto cada tamanho gasta da ficha
// ("2 = o dobro"); a api calcula preço, custo e lucro de 1 unidade vendida nesse tamanho.
// Os números vêm da ficha SALVA; o campo de multiplicador é editável e vai junto no "Salvar ficha".
import { Input, MoneyText } from '@/shared/ui'
import type { FichaTamanhoSaida } from '@/shared/contracts/_generated/ficha_tecnica'

interface Props {
  tamanhos: FichaTamanhoSaida[]
  /** Multiplicador digitado por opção (texto, para aceitar a vírgula). */
  valores: Record<string, string>
  onChange: (opcaoId: string, valor: string) => void
}

export function TamanhosFicha({ tamanhos, valores, onChange }: Props) {
  return (
    <section className="grid gap-3 rounded-input border border-linha bg-papel-2/40 p-3" aria-label="Custo e lucro por tamanho">
      <div>
        <h3 className="text-sm font-semibold text-tinta">Custo e lucro por tamanho</h3>
        <p className="mt-1 text-xs text-tinta-2">
          A ficha acima vale para 1 unidade do tamanho base. Em &quot;Gasta quantas vezes a ficha&quot; diga quanto cada
          tamanho gasta: 1 = igual, 2 = o dobro, 0,5 = metade. A baixa do estoque segue esse número.
        </p>
      </div>
      <ul className="grid gap-3">
        {tamanhos.map((t) => (
          <li
            key={t.opcao_id}
            className="grid gap-2 rounded-input border border-linha bg-cartao p-3 text-sm sm:grid-cols-[minmax(0,1fr)_9rem] sm:items-center"
          >
            <div className="grid gap-1">
              <span className="font-medium text-tinta">
                {t.nome} <span className="text-xs font-normal text-tinta-2">({t.grupo_nome})</span>
              </span>
              <span className="text-xs text-tinta-2">
                Vende por <MoneyText centavos={t.preco_centavos} /> · custo <MoneyText centavos={t.custo_centavos} />
              </span>
              <span className={t.lucro_centavos !== null && t.lucro_centavos < 0 ? 'font-semibold text-barro-texto' : 'font-semibold text-tinta'}>
                {t.lucro_centavos === null ? (
                  'Lucro: salve a ficha para calcular'
                ) : (
                  <>
                    Lucro de <MoneyText centavos={t.lucro_centavos} />
                    {t.margem_percentual !== null && ` (${String(t.margem_percentual).replace('.', ',')}%)`}
                  </>
                )}
              </span>
            </div>
            <label className="grid gap-1 text-xs font-medium text-tinta">
              Gasta quantas vezes a ficha
              <Input
                value={valores[t.opcao_id] ?? ''}
                onChange={(e) => onChange(t.opcao_id, e.target.value)}
                inputMode="decimal"
                placeholder="1"
                className="text-right"
                aria-label={`Quantas vezes a ficha o tamanho ${t.nome} gasta`}
              />
            </label>
          </li>
        ))}
      </ul>
    </section>
  )
}
