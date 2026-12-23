// Caixa de marcar com rótulo, dica, erro e alvo de toque de 44 px. As props do <input> passam direto,
// inclusive as do register() do react-hook-form. Funciona solta ou dentro de um Field.
import { useContext, useId, type InputHTMLAttributes, type ReactNode, type Ref } from 'react'
import { cn } from './cn'
import { CampoCtx } from './campo_ctx'

export interface CaixaMarcarProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'size'> {
  /** Texto ao lado da caixa; é o nome dela (um `aria-label` vence). Sem rótulo (célula de tabela), passe `aria-label`. */
  rotulo?: ReactNode
  /** Linha de ajuda sob o rótulo. */
  dica?: ReactNode
  /** Mensagem de erro, mostrada abaixo. */
  erro?: string
  /** Só o estado visual de erro: o Field entrega junto com o id e a descrição. */
  invalido?: boolean
  /** `cartao`: linha com borda, destacada quando marcada. Para opções de configuração. */
  variante?: 'linha' | 'cartao'
  /** Posição da caixa num rótulo de várias linhas. Padrão: `topo` na linha com dica, senão `centro`. */
  alinhar?: 'centro' | 'topo'
  /** Classes do <label> (a linha inteira). */
  className?: string
  ref?: Ref<HTMLInputElement>
}

/**
 * @peca CaixaMarcar
 * @use Caixa de marcar com rótulo, dica e erro.
 * @nao Ligar algo que vale na hora: Switch.
 * @exemplo <CaixaMarcar rotulo="Aceito" checked={v} onChange={(e) => setV(e.target.checked)} />
 */
export function CaixaMarcar({
  rotulo,
  dica,
  erro,
  invalido,
  variante = 'linha',
  alinhar,
  className,
  id,
  disabled,
  'aria-describedby': descritoPor,
  ...input
}: CaixaMarcarProps) {
  const proprio = useId()
  const campo = useContext(CampoCtx)
  // Sozinha dentro de um Field sem rótulo próprio, o nome vem do <label> do Field.
  const nomeDoCampo = rotulo == null && campo != null && !campo.grupo
  const idInput = id ?? (nomeDoCampo ? campo.id : proprio)
  const rotuloId = `${idInput}-texto`
  const dicaId = `${idInput}-dica`
  const erroId = `${idInput}-erro`
  const topo = (alinhar ?? (variante === 'linha' && dica ? 'topo' : 'centro')) === 'topo'
  const descricao = [descritoPor, dica ? dicaId : null, erro ? erroId : null].filter(Boolean).join(' ')

  const linha = (
    <label
      className={cn(
        'flex min-h-6 gap-2 text-sm text-tinta pointer-coarse:min-h-11',
        topo ? 'items-start' : 'items-center',
        // No toque a caixa de uma linha fica no meio dos 44 px; a do topo desce junto com o texto.
        topo && 'pointer-coarse:py-2.5',
        rotulo == null && 'inline-flex min-w-6 justify-center pointer-coarse:min-w-11',
        variante === 'cartao' &&
          'min-h-11 select-none gap-3 rounded-input border border-linha px-3 py-2.5 font-medium transition-colors hover:bg-papel-2 has-checked:border-salvia has-checked:bg-salvia-claro/40',
        disabled ? 'cursor-not-allowed opacity-70' : 'cursor-pointer',
        className,
      )}
    >
      <input
        {...input}
        type="checkbox"
        id={idInput}
        disabled={disabled}
        aria-labelledby={rotulo != null && !input['aria-label'] ? rotuloId : input['aria-labelledby']}
        aria-describedby={descricao || undefined}
        aria-invalid={invalido || erro ? true : input['aria-invalid']}
        className={cn('size-4 flex-none accent-salvia', topo && 'mt-0.5')}
      />
      {rotulo != null && (
        <span className="flex min-w-0 flex-col">
          <span id={rotuloId}>{rotulo}</span>
          {dica && (
            <span id={dicaId} className="text-xs font-normal text-tinta-2">
              {dica}
            </span>
          )}
        </span>
      )}
    </label>
  )

  if (!erro) return linha
  return (
    <div className="flex flex-col gap-1.5">
      {linha}
      <p id={erroId} className="text-xs text-barro-texto" role="alert">
        {erro}
      </p>
    </div>
  )
}
