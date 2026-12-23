import { useId, type ReactNode } from 'react'
import { cloneElement, isValidElement } from 'react'
import { InfoHint } from './InfoHint'
import { CampoCtx } from './campo_ctx'

interface FieldProps {
  label: string
  /** Mensagem de erro amigável (de react-hook-form/zod). */
  erro?: string
  /**
   * Explicação do campo. Sempre mostrada num ícone (?) ao lado do label (tooltip do
   * InfoHint), nunca como texto abaixo do campo: assim não desalinha grids nem polui a tela.
   */
  dica?: string
  /**
   * O conteúdo é um grupo (vários botões ou caixas, um SegmentedControl, um seletor composto):
   * vira <fieldset> com <legend>. Sem isto, o rótulo aponta para um controle só.
   */
  grupo?: boolean
  /**
   * O controle único (Input, Select, DateInput, MoneyInput etc.), como filho DIRETO: ele recebe
   * id/aria automaticamente. Dentro de uma <div> a ligação se perde (use `grupo`).
   */
  children: ReactNode
}

/**
 * @peca Field
 * @use Rótulo, dica e erro de um campo. Use grupo para vários controles.
 * @nao Caixa de marcar solta: CaixaMarcar.
 * @exemplo <Field label="Nome" erro={erro}><Input /></Field>
 */
// Envolve um controle com label, dica e mensagem de erro, ligando os ids
// para acessibilidade. Compatível com react-hook-form (o controle recebe
// register() via spread no children). A `dica` vira sempre o ícone (?) ao lado do label.
export function Field({ label, erro, dica, grupo = false, children }: FieldProps) {
  const id = useId()
  const erroId = `${id}-erro`
  const rotuloId = `${id}-rotulo`

  const controle = !grupo && isValidElement(children)
    ? cloneElement(children as React.ReactElement<Record<string, unknown>>, {
        id,
        invalido: Boolean(erro) || undefined,
        'aria-describedby': erro ? erroId : undefined,
      })
    : children

  const ajuda = dica && <InfoHint texto={dica} rotulo={`Sobre: ${label}`} />
  const mensagem = erro && (
    <p id={erroId} className="text-xs text-barro-texto" role="alert">
      {erro}
    </p>
  )

  if (grupo) {
    return (
      <CampoCtx.Provider value={{ id, rotuloId, grupo }}>
        {/* aria-labelledby: o nome do grupo é só o rótulo, sem o botão (?) que mora no <legend>. */}
        <fieldset
          aria-labelledby={rotuloId}
          aria-describedby={erro ? erroId : undefined}
          className="flex min-w-0 flex-col gap-1.5"
        >
          <legend className="mb-1.5 p-0">
            <span className="flex items-center gap-1.5 pointer-coarse:min-h-8">
              <span id={rotuloId} className="text-sm font-medium text-tinta">
                {label}
              </span>
              {ajuda}
            </span>
          </legend>
          {children}
          {mensagem}
        </fieldset>
      </CampoCtx.Provider>
    )
  }

  return (
    <CampoCtx.Provider value={{ id, rotuloId, grupo }}>
    <div className="flex flex-col gap-1.5">
      {/* A dica fica fora do <label>: dentro dele o botão (?) entra no nome acessível do
          campo ("Nome Sobre: Nome") e o leitor de tela e os testes leem o rótulo errado. */}
      {/* No toque, a linha tem a mesma altura com ou sem o (?), para os campos lado a lado não desalinharem. */}
      <div className="flex items-center gap-1.5 pointer-coarse:min-h-8">
        <label id={rotuloId} htmlFor={id} className="text-sm font-medium text-tinta">
          {label}
        </label>
        {ajuda}
      </div>
      {controle}
      {mensagem}
    </div>
    </CampoCtx.Provider>
  )
}
