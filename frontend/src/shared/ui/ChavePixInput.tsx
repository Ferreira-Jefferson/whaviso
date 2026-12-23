// ChavePixInput: um campo só para a chave Pix. O tipo (CPF, CNPJ, e-mail, telefone ou aleatória)
// sai do texto digitado, sem o dono escolher antes (ver chave_pix.ts). Só quando os 11 dígitos
// servem como CPF e como celular, o campo pergunta qual é. Presentacional/controlado, como
// PhoneInput/MoneyInput: quem usa cuida do estado e do salvar (não há API aqui).
// Exporta também DicaTipoChave (dica passiva), usável sozinha em campos de chave sem seletor de tipo.
import { Check } from 'lucide-react'
import { Field } from './Field'
import { Input } from './Input'
import { ROTULO_TIPO_CHAVE } from '../format'
import { detectarTipoChavePix, type TipoChavePix } from '../contracts'
import { inferirChavePix } from './chave_pix'

interface ChavePixInputProps {
  chave: string
  onChaveChange: (v: string) => void
  /** Resposta à pergunta "CPF ou celular?", só usada quando a chave é ambígua. */
  escolha: TipoChavePix | ''
  onEscolhaChange: (t: TipoChavePix | '') => void
  erroChave?: string
  /** Rótulo do campo da chave (padrão "Nova chave Pix"). */
  rotuloChave?: string
}

/**
 * @peca ChavePixInput
 * @use Digitar chave Pix. Descobre o tipo sozinho.
 * @nao Só a dica do tipo: DicaTipoChave. Chave já salva: SecretField.
 * @exemplo <ChavePixInput chave={c} onChaveChange={setC} escolha={t} onEscolhaChange={setT} />
 */
export function ChavePixInput({
  chave,
  onChaveChange,
  escolha,
  onEscolhaChange,
  erroChave,
  rotuloChave = 'Nova chave Pix',
}: ChavePixInputProps) {
  const inferencia = inferirChavePix(chave, escolha)

  return (
    <div className="flex flex-col gap-1.5">
      <Field label={rotuloChave} erro={erroChave}>
        <Input
          placeholder="CPF, CNPJ, e-mail, celular ou chave aleatória"
          autoComplete="off"
          value={chave}
          onChange={(e) => {
            onChaveChange(e.target.value)
            // Chave nova, pergunta nova.
            if (escolha) onEscolhaChange('')
          }}
          invalido={Boolean(erroChave)}
        />
      </Field>

      {inferencia.ambigua ? (
        <div role="group" aria-label="Esta chave é CPF ou celular?" className="flex flex-wrap items-center gap-2 rounded-input border border-linha bg-salvia-claro px-3 py-2 text-xs text-tinta-2">
          <span className="flex-1">São 11 números. Esta chave é:</span>
          <button type="button" onClick={() => onEscolhaChange('cpf')} className="rounded-full bg-salvia px-3 py-1 font-medium text-papel pointer-coarse:min-h-11 pointer-coarse:px-4">
            CPF
          </button>
          <button type="button" onClick={() => onEscolhaChange('telefone')} className="rounded-full bg-salvia px-3 py-1 font-medium text-papel pointer-coarse:min-h-11 pointer-coarse:px-4">
            Celular
          </button>
        </div>
      ) : inferencia.tipo ? (
        <p className="flex items-center gap-1 text-xs text-salvia">
          <Check strokeWidth={2} className="size-3.5" />
          Reconhecida como {ROTULO_TIPO_CHAVE[inferencia.tipo]}.
          {inferencia.tipo === 'telefone' && inferencia.chave !== chave.trim() ? ' Vai com +55 na frente.' : ''}
        </p>
      ) : null}
    </div>
  )
}

/**
 * @peca DicaTipoChave
 * @use Dica do tipo de chave Pix sob um campo próprio.
 * @nao Campo completo de chave: ChavePixInput.
 * @exemplo <DicaTipoChave chave={chave} />
 */
// Mensagem passiva sob um campo de chave: diz o tipo que parece ser e, quando há
// um tipo escolhido, se bate ou diverge. Usável sozinha (ex.: chave de terceiro
// no "vou pagar", sem seletor de tipo) passando só `chave`.
export function DicaTipoChave({
  chave,
  tipo,
}: {
  chave: string
  tipo?: TipoChavePix | ''
}) {
  const detectado = detectarTipoChavePix(chave)
  if (!detectado) return null

  if (tipo && tipo === detectado) {
    return (
      <p className="mt-1.5 flex items-center gap-1 text-xs text-salvia">
        <Check strokeWidth={2} className="size-3.5" />
        Combina com {ROTULO_TIPO_CHAVE[detectado]}.
      </p>
    )
  }
  if (tipo && tipo !== detectado) {
    return (
      <p className="mt-1.5 text-xs text-barro-texto">
        Isto parece {ROTULO_TIPO_CHAVE[detectado]}, mas o tipo escolhido é outro.
      </p>
    )
  }
  return <p className="mt-1.5 text-xs text-tinta-2">Parece {ROTULO_TIPO_CHAVE[detectado]}.</p>
}
