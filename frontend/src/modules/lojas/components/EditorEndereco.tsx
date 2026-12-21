// Editor do endereco da loja. Estado controlado pelo formulario (so strings); a montagem
// e a validacao do contrato (Endereco) ficam no FormularioLoja. Deixar tudo vazio = sem endereco.
import { useEffect, useRef, useState } from 'react'
import { buscarCep, cepComOitoDigitos } from '@/shared/cep'
import { Field, Input } from '@/shared/ui'
import type { EnderecoForm } from '../campos'

function formatarCep(bruto: string): string {
  const d = bruto.replace(/\D/g, '').slice(0, 8)
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d
}

export function EditorEndereco({
  valor,
  onChange,
}: {
  valor: EnderecoForm
  onChange: (proximo: EnderecoForm) => void
}) {
  const set = (campo: keyof EnderecoForm, v: string) => onChange({ ...valor, [campo]: v })
  const [aviso, setAviso] = useState<string | null>(null)
  // Refs: a resposta chega depois e precisa do valor mais novo do formulário e do último CEP pedido.
  const valorRef = useRef(valor)
  valorRef.current = valor
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange

  // Com 8 dígitos, o CEP preenche rua, bairro, cidade e UF. Se a consulta falhar, os campos seguem livres.
  const cep = cepComOitoDigitos(valor.cep)
  // O CEP que já veio salvo com a loja não consulta de novo: não sobrescreve o endereço gravado.
  const ultimoCep = useRef<string | null>(cep)
  useEffect(() => {
    if (!cep) {
      ultimoCep.current = null
      setAviso(null)
      return
    }
    if (ultimoCep.current === cep) return
    ultimoCep.current = cep
    const ctl = new AbortController()
    setAviso('Buscando o endereço...')
    buscarCep(cep, ctl.signal)
      .then((e) => {
        if (ctl.signal.aborted) return
        if (!e) {
          setAviso('CEP não encontrado. Preencha o endereço à mão.')
          return
        }
        setAviso(null)
        onChangeRef.current({
          ...valorRef.current,
          // Só troca o que o CEP trouxe: CEP geral de cidade vem sem rua, e o que o dono digitou fica.
          logradouro: e.logradouro || valorRef.current.logradouro,
          bairro: e.bairro || valorRef.current.bairro,
          cidade: e.cidade || valorRef.current.cidade,
          uf: e.uf || valorRef.current.uf,
        })
      })
      .catch(() => {
        if (!ctl.signal.aborted) setAviso('Não foi possível buscar o CEP agora. Preencha o endereço à mão.')
      })
    return () => ctl.abort()
  }, [cep])

  return (
    <div className="grid gap-4 sm:grid-cols-6">
      <div className="sm:col-span-2">
        <Field label="CEP">
          <Input
            value={formatarCep(valor.cep)}
            onChange={(e) => set('cep', e.target.value.replace(/\D/g, '').slice(0, 8))}
            placeholder="00000-000"
            inputMode="numeric"
            autoComplete="off"
          />
        </Field>
        <p role="status" className="mt-1 text-xs text-tinta-2">
          {aviso ?? 'Digite o CEP e o endereço aparece sozinho.'}
        </p>
      </div>
      <div className="sm:col-span-4">
        <Field label="Rua">
          <Input
            value={valor.logradouro}
            onChange={(e) => set('logradouro', e.target.value)}
            placeholder="Ex.: Av. Paulista"
            maxLength={200}
            autoComplete="off"
          />
        </Field>
      </div>
      <div className="sm:col-span-2">
        <Field label="Número">
          <Input
            value={valor.numero}
            onChange={(e) => set('numero', e.target.value)}
            placeholder="Ex.: 1000"
            maxLength={20}
            autoComplete="off"
          />
        </Field>
      </div>
      <div className="sm:col-span-4">
        <Field label="Complemento" dica="Opcional: sala, bloco, ponto de referência.">
          <Input
            value={valor.complemento}
            onChange={(e) => set('complemento', e.target.value)}
            placeholder="Opcional"
            maxLength={100}
            autoComplete="off"
          />
        </Field>
      </div>
      <div className="sm:col-span-3">
        <Field label="Bairro">
          <Input
            value={valor.bairro}
            onChange={(e) => set('bairro', e.target.value)}
            maxLength={100}
            autoComplete="off"
          />
        </Field>
      </div>
      <div className="sm:col-span-2">
        <Field label="Cidade">
          <Input
            value={valor.cidade}
            onChange={(e) => set('cidade', e.target.value)}
            maxLength={100}
            autoComplete="off"
          />
        </Field>
      </div>
      <div className="sm:col-span-1">
        <Field label="UF">
          <Input
            value={valor.uf}
            onChange={(e) => set('uf', e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 2))}
            placeholder="SP"
            autoCapitalize="characters"
            autoComplete="off"
          />
        </Field>
      </div>
    </div>
  )
}
