// /plataforma/templates: a operadora cadastra o template de campanha que a Meta aprovou. A loja so
// escolhe entre os aprovados ao criar a campanha. O texto nasce na Meta; aqui so se registra o
// nome aprovado, o texto e os nomes das variáveis. O template vale para todas as lojas: o api_client
// proíbe `loja_id` no corpo, então o formulário nunca o envia (a api assume o padrão da plataforma).
import { useState, type FormEvent } from 'react'
import { Badge, Banner, Button, Card, EmptyState, ErrorState, Field, Input, PageHeader, Select, Skeleton, Textarea, useToast } from '@/shared/ui'
import { mensagemDeErro } from '@/shared/api_client'
import {
  useCadastrarTemplate,
  useMudarTemplate,
  useTemplatesConsole,
  type PlataformaTemplateDTO,
} from '../api'

type StatusMeta = 'pendente' | 'aprovado' | 'rejeitado'

const STATUS_ROTULO: Record<StatusMeta, string> = {
  pendente: 'Aguardando a Meta',
  aprovado: 'Aprovado',
  rejeitado: 'Rejeitado',
}
const STATUS_TOM = { pendente: 'atencao', aprovado: 'sucesso', rejeitado: 'erro' } as const

export default function Templates() {
  const consulta = useTemplatesConsole()
  return (
    <div className="animate-rise">
      <PageHeader
        titulo="Templates de campanha"
        descricao="Cadastre a mensagem que a Meta aprovou. A loja vê os templates aprovados ao criar uma campanha."
      />
      <div className="flex flex-col gap-6">
        <FormNovo />
        {consulta.isPending ? (
          <Skeleton className="h-24 w-full" />
        ) : consulta.isError ? (
          <ErrorState aoTentarDeNovo={() => void consulta.refetch()} />
        ) : consulta.data.itens.length === 0 ? (
          <EmptyState titulo="Nenhum template de campanha cadastrado" descricao="Cadastre o primeiro acima, depois que a Meta aprovar." />
        ) : (
          <ul className="flex flex-col gap-3">
            {consulta.data.itens.map((t) => (
              <LinhaTemplate key={t.id} t={t} />
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

function LinhaTemplate({ t }: { t: PlataformaTemplateDTO }) {
  const mudar = useMudarTemplate()
  const { mostrarToast } = useToast()
  const agir = (patch: { status_meta?: StatusMeta; ativo?: boolean }, aviso: string) =>
    mudar.mutate(
      { id: t.id, patch },
      { onSuccess: () => mostrarToast(aviso), onError: (e) => mostrarToast(mensagemDeErro(e, 'mudar o template'), { tom: 'erro' }) },
    )
  return (
    <li>
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-medium text-tinta">
              {t.nome_legivel} <span className="text-tinta-2">({t.chave}, {t.nome_meta})</span>
            </p>
            <p className="mt-1 text-xs text-tinta-2">{t.loja_nome ? `Só a loja ${t.loja_nome}` : 'Todas as lojas'}</p>
            <p className="mt-2 whitespace-pre-line break-words text-sm text-tinta">{t.texto}</p>
          </div>
          <div className="flex flex-col items-end gap-2">
            <Badge tom={STATUS_TOM[t.status_meta]}>{STATUS_ROTULO[t.status_meta]}</Badge>
            <Badge tom={t.ativo ? 'marca' : 'neutro'}>{t.ativo ? 'Ativo' : 'Inativo'}</Badge>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {t.status_meta !== 'aprovado' && (
            <Button
              variante="secondary"
              loading={mudar.isPending}
              onClick={() => agir({ status_meta: 'aprovado', ativo: true }, 'Template aprovado e ativo.')}
            >
              Marcar como aprovado
            </Button>
          )}
          {t.status_meta === 'pendente' && (
            <Button variante="secondary" loading={mudar.isPending} onClick={() => agir({ status_meta: 'rejeitado' }, 'Template rejeitado.')}>
              Marcar como rejeitado
            </Button>
          )}
          {t.status_meta === 'aprovado' && (
            <Button
              variante="secondary"
              loading={mudar.isPending}
              onClick={() => agir({ ativo: !t.ativo }, t.ativo ? 'Template desativado.' : 'Template ativado.')}
            >
              {t.ativo ? 'Desativar' : 'Ativar'}
            </Button>
          )}
        </div>
      </Card>
    </li>
  )
}

function FormNovo() {
  const cadastrar = useCadastrarTemplate()
  const { mostrarToast } = useToast()
  const [chave, setChave] = useState('camp.')
  const [nomeMeta, setNomeMeta] = useState('')
  const [nomeLegivel, setNomeLegivel] = useState('')
  const [preco, setPreco] = useState('')
  const [texto, setTexto] = useState('')
  const [variaveis, setVariaveis] = useState('')
  const [status, setStatus] = useState<StatusMeta>('aprovado')
  const [erro, setErro] = useState<string | null>(null)

  const aoEnviar = (e: FormEvent) => {
    e.preventDefault()
    setErro(null)
    cadastrar.mutate(
      {
        chave: chave.trim(),
        nome_meta: nomeMeta.trim(),
        idioma: 'pt_BR',
        nome_legivel: nomeLegivel.trim(),
        categoria_meta: 'MARKETING',
        preco_envio_centavos: preco.trim() === '' ? null : Number.parseInt(preco, 10),
        texto: texto.trim(),
        variaveis: variaveis.split(',').map((v) => v.trim()).filter(Boolean),
        status_meta: status,
      },
      {
        onSuccess: () => {
          mostrarToast('Template cadastrado.')
          setChave('camp.')
          setNomeMeta('')
          setNomeLegivel('')
          setPreco('')
          setTexto('')
          setVariaveis('')
        },
        onError: (err) => setErro(mensagemDeErro(err, 'cadastrar o template')),
      },
    )
  }

  return (
    <Card>
      <form className="flex flex-col gap-4" onSubmit={aoEnviar}>
        <h2 className="text-lg text-salvia">Cadastrar template aprovado</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Chave" dica='Comece com "camp." (ex.: camp.promo_dia).'>
            <Input value={chave} onChange={(e) => setChave(e.target.value)} maxLength={45} />
          </Field>
          <Field label="Nome na Meta" dica="Exatamente como a Meta aprovou (minúsculas, números e _).">
            <Input value={nomeMeta} onChange={(e) => setNomeMeta(e.target.value)} maxLength={100} />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nome para a loja" dica="Como a dona vê o template na lista (com acento).">
            <Input value={nomeLegivel} onChange={(e) => setNomeLegivel(e.target.value)} maxLength={60} />
          </Field>
          <Field label="Preço por mensagem (centavos)" dica="Estimativa da Meta. Vazio: a tela não mostra custo.">
            <Input value={preco} onChange={(e) => setPreco(e.target.value.replace(/\D/g, ''))} inputMode="numeric" maxLength={6} />
          </Field>
        </div>
        <Field label="Texto aprovado" dica="Use {{1}}, {{2}}... no lugar das variáveis, como na Meta.">
          <Textarea value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={1024} rows={3} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Variáveis" dica="Um nome para cada {{n}}, em ordem, separados por vírgula (ex.: cliente_nome, produto).">
            <Input value={variaveis} onChange={(e) => setVariaveis(e.target.value)} />
          </Field>
          <Field label="Situação na Meta">
            <Select
              ariaLabel="Situação na Meta"
              value={status}
              onChange={setStatus}
              options={[
                { value: 'aprovado', label: 'Aprovado (já pode usar)' },
                { value: 'pendente', label: 'Aguardando a Meta' },
              ]}
            />
          </Field>
        </div>
        {erro && <Banner tom="erro">{erro}</Banner>}
        <div>
          <Button type="submit" variante="primary" loading={cadastrar.isPending} disabled={!chave.trim() || !nomeMeta.trim() || !nomeLegivel.trim() || !texto.trim()}>
            Cadastrar template
          </Button>
        </div>
      </form>
    </Card>
  )
}
