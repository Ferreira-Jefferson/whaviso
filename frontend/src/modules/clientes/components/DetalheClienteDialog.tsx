// Detalhe de um cliente num modal: nome (editavel), telefone MASCARADO (PII) com o botao
// "Mostrar número" para quem pode ligar (dono/gerente), resumo de consumo (pedidos, gasto, ultimo pedido) e enderecos.
import { useEffect, useState, type ReactNode } from 'react'
import { FileText, MapPin, Package, Wallet } from 'lucide-react'
import { ApiError } from '@/shared/api_client'
import { usePodeNaLojaAtiva } from '@/shared/tenant'
import { formatarData, rotuloCliente } from '@/shared/format'
import {
  Avatar,
  Badge,
  Button,
  cn,
  Dialog,
  ErrorState,
  Field,
  Input,
  MoneyText,
  Skeleton,
  TelefoneRevelavel,
  Textarea,
  AlertaClienteSuspeito,
  useToast,
} from '@/shared/ui'
import { ReceberFiado } from '@/shared/fiado'
import { FiadoEmAberto } from './FiadoEmAberto'
import { revelarTelefoneCliente, useAtualizarCliente, useClienteDetalhe, type ClienteDetalhe } from '../api'

interface Props {
  /** Id do cliente aberto; null fecha o modal. */
  id: string | null
  aoFechar: () => void
}

export function DetalheClienteDialog({ id, aoFechar }: Props) {
  const consulta = useClienteDetalhe(id)
  const cliente = consulta.data

  return (
    <Dialog aberto={id != null} onFechar={aoFechar} titulo="Cliente" className="max-w-lg">
      {consulta.isPending && <EsqueletoDetalhe />}
      {consulta.isError && (
        <ErrorState aoTentarDeNovo={() => void consulta.refetch()} />
      )}
      {cliente && <Corpo cliente={cliente} />}
    </Dialog>
  )
}

function Corpo({ cliente }: { cliente: ClienteDetalhe }) {
  const podeRevelar = usePodeNaLojaAtiva('dados_sensiveis:revelar')
  const podeReceber = usePodeNaLojaAtiva('caixa:gerir')
  const { total, total_gasto_centavos, ultimo_pedido_em } = cliente.resumo_pedidos
  return (
    <div className="flex flex-col gap-5 text-left">
      <div className="flex items-start gap-3">
        <Avatar nome={cliente.nome} tamanho="lg" tom="neutro" />
        <div className="min-w-0 flex-1">
          <EditarNome id={cliente.id} nome={cliente.nome} criadoEm={cliente.criado_em} />
        </div>
      </div>

      <div className="flex items-center gap-2 rounded-input border border-linha bg-papel-2 px-3 py-2 text-sm">
        <TelefoneRevelavel mascarado={cliente.telefone_mascarado} aoRevelar={() => revelarTelefoneCliente(cliente.id)} podeRevelar={podeRevelar} />
      </div>

      <MarcaSuspeito
        id={cliente.id}
        suspeito={cliente.suspeito ?? false}
        motivo={cliente.suspeito_motivo ?? null}
        desde={cliente.suspeito_em ?? null}
      />

      <EditarDocumento id={cliente.id} resumo={cliente.documento_resumo} />

      <div className="grid grid-cols-3 gap-2.5">
        <Tile icone={<Package className="size-4" aria-hidden />} rotulo="Pedidos" valor={<span className="tabular-nums">{total}</span>} />
        <Tile icone={<Wallet className="size-4" aria-hidden />} rotulo="Gasto" valor={<MoneyText centavos={total_gasto_centavos} />} />
        <Tile
          icone={<Package className="size-4" aria-hidden />}
          rotulo="Último pedido"
          valor={<span className="tabular-nums">{ultimo_pedido_em ? formatarData(ultimo_pedido_em) : 'Nenhum'}</span>}
        />
      </div>

      <FiadoEmAberto centavos={cliente.resumo_pedidos.fiado_em_aberto_centavos} />
      {podeReceber && <ReceberFiado clienteId={cliente.id} temFiado={cliente.resumo_pedidos.fiado_em_aberto_centavos > 0} />}

      <section>
        <h3 className="mb-2 flex items-center gap-1.5 text-sm font-medium text-tinta">
          <MapPin className="size-4 text-tinta-2" aria-hidden />
          Endereços
          {cliente.enderecos.length > 0 && (
            <span className="text-tinta-2">({cliente.enderecos.length})</span>
          )}
        </h3>
        {cliente.enderecos.length === 0 ? (
          <p className="text-sm text-tinta-2">Nenhum endereço cadastrado.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {cliente.enderecos.map((e) => (
              <li key={e.id} className="rounded-input border border-linha bg-papel-2 px-3 py-2 text-sm">
                {(e.apelido || !e.ativo) && (
                  <div className="mb-0.5 flex items-center gap-2">
                    {e.apelido && <span className="font-medium text-tinta">{e.apelido}</span>}
                    {!e.ativo && <Badge tom="neutro">Inativo</Badge>}
                  </div>
                )}
                <p className={e.apelido ? 'text-tinta-2' : 'text-tinta'}>{linhaEndereco(e)}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

function EditarNome({ id, nome, criadoEm }: { id: string; nome: string | null; criadoEm?: string }) {
  const [editando, setEditando] = useState(false)
  const [valor, setValor] = useState(nome ?? '')
  const [erro, setErro] = useState<string | null>(null)
  const atualizar = useAtualizarCliente()
  const { mostrarToast } = useToast()

  // Re-sincroniza o rascunho quando troca o cliente aberto no modal.
  useEffect(() => {
    setValor(nome ?? '')
    setEditando(false)
    setErro(null)
  }, [id, nome])

  if (!editando) {
    return (
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p
            className={cn(
              'truncate font-display text-xl font-semibold',
              nome ? 'text-tinta' : 'italic text-tinta-2',
            )}
          >
            {rotuloCliente(nome)}
          </p>
          {criadoEm && (
            <p className="mt-0.5 text-xs text-tinta-2">Cliente desde {formatarData(criadoEm)}</p>
          )}
        </div>
        <Button variante="ghost" onClick={() => setEditando(true)} className="flex-none">
          Editar nome
        </Button>
      </div>
    )
  }

  const salvar = () => {
    const limpo = valor.trim()
    if (limpo.length === 0) {
      setErro('Informe um nome.')
      return
    }
    setErro(null)
    atualizar.mutate(
      { id, nome: limpo },
      {
        onSuccess: () => {
          setEditando(false)
          mostrarToast('Nome atualizado.', { tom: 'sucesso' })
        },
        onError: (e) => setErro(e instanceof ApiError ? e.message : 'Não foi possível salvar o nome.'),
      },
    )
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        salvar()
      }}
      className="flex flex-col gap-3"
    >
      <Field label="Nome" erro={erro ?? undefined}>
        <Input value={valor} onChange={(e) => setValor(e.target.value)} maxLength={120} autoFocus placeholder="Nome do cliente" />
      </Field>
      <div className="flex gap-2">
        <Button type="submit" loading={atualizar.isPending}>
          Salvar
        </Button>
        <Button
          type="button"
          variante="secondary"
          disabled={atualizar.isPending}
          onClick={() => {
            setEditando(false)
            setValor(nome ?? '')
            setErro(null)
          }}
        >
          Cancelar
        </Button>
      </div>
    </form>
  )
}

/** CPF/CNPJ para a nota fiscal: o número inteiro nunca volta da api, só o resumo ("CPF final 4725"). */
function EditarDocumento({ id, resumo }: { id: string; resumo: string | null }) {
  const [editando, setEditando] = useState(false)
  const [valor, setValor] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const atualizar = useAtualizarCliente()
  const { mostrarToast } = useToast()

  useEffect(() => {
    setValor('')
    setEditando(false)
    setErro(null)
  }, [id])

  const salvar = (documento: string | null) => {
    if (documento !== null && documento.trim().length === 0) {
      setErro('Digite o CPF ou o CNPJ.')
      return
    }
    setErro(null)
    atualizar.mutate(
      { id, documento },
      {
        onSuccess: () => {
          setEditando(false)
          setValor('')
          mostrarToast(documento === null ? 'CPF/CNPJ removido.' : 'CPF/CNPJ guardado.', { tom: 'sucesso' })
        },
        onError: (e) => setErro(e instanceof ApiError ? e.message : 'Não foi possível salvar o CPF/CNPJ.'),
      },
    )
  }

  if (!editando) {
    return (
      <div className="flex items-center gap-2 rounded-input border border-linha px-3 py-2 text-sm">
        <FileText className="size-4 flex-none text-tinta-2" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="text-tinta">{resumo ?? 'CPF ou CNPJ não informado'}</p>
          <p className="text-xs text-tinta-2">Usado para pôr o comprador na nota fiscal (empresa ou pessoa).</p>
        </div>
        <Button variante="ghost" onClick={() => setEditando(true)} className="flex-none">
          {resumo ? 'Trocar' : 'Informar'}
        </Button>
        {resumo && (
          <Button variante="ghost" loading={atualizar.isPending} onClick={() => salvar(null)} className="flex-none">
            Remover
          </Button>
        )}
      </div>
    )
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        salvar(valor)
      }}
      className="flex flex-col gap-3 rounded-input border border-linha p-3"
    >
      <Field label="CPF ou CNPJ do cliente" erro={erro ?? undefined} dica="Pode digitar com pontos e traço. Só serve para a nota fiscal.">
        <Input
          value={valor}
          onChange={(e) => setValor(e.target.value)}
          inputMode="numeric"
          maxLength={18}
          autoFocus
          placeholder="000.000.000-00 ou 00.000.000/0000-00"
        />
      </Field>
      <div className="flex gap-2">
        <Button type="submit" loading={atualizar.isPending}>
          Salvar
        </Button>
        <Button
          type="button"
          variante="secondary"
          disabled={atualizar.isPending}
          onClick={() => {
            setEditando(false)
            setValor('')
            setErro(null)
          }}
        >
          Cancelar
        </Button>
      </div>
    </form>
  )
}

/** Marca de cliente suspeito (golpe): aparece como alerta para toda a equipe; só quem gerencia clientes muda. */
function MarcaSuspeito({
  id,
  suspeito,
  motivo,
  desde,
}: {
  id: string
  suspeito: boolean
  motivo: string | null
  desde: string | null
}) {
  const podeGerir = usePodeNaLojaAtiva('clientes:gerir')
  const [marcando, setMarcando] = useState(false)
  const [texto, setTexto] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const atualizar = useAtualizarCliente()
  const { mostrarToast } = useToast()

  useEffect(() => {
    setMarcando(false)
    setTexto('')
    setErro(null)
  }, [id])

  const aoFalhar = (e: Error) => setErro(e instanceof ApiError ? e.message : 'Não foi possível salvar a marca.')

  const marcar = () => {
    setErro(null)
    const limpo = texto.trim()
    atualizar.mutate(
      { id, suspeito: true, suspeito_motivo: limpo.length > 0 ? limpo : null },
      {
        onSuccess: () => {
          setMarcando(false)
          setTexto('')
          mostrarToast('Cliente marcado como suspeito.', { tom: 'sucesso' })
        },
        onError: aoFalhar,
      },
    )
  }

  const remover = () => {
    setErro(null)
    atualizar.mutate(
      { id, suspeito: false },
      { onSuccess: () => mostrarToast('Marca de suspeito removida.', { tom: 'sucesso' }), onError: aoFalhar },
    )
  }

  if (suspeito) {
    return (
      <div className="flex flex-col gap-2">
        <AlertaClienteSuspeito motivo={motivo} compacto />
        {desde && <p className="text-xs text-tinta-2">Marcado em {formatarData(desde)}</p>}
        {podeGerir && (
          <div>
            <Button variante="secondary" loading={atualizar.isPending} onClick={remover}>
              Remover marca
            </Button>
          </div>
        )}
        {erro && <p className="text-sm text-barro">{erro}</p>}
      </div>
    )
  }

  if (!podeGerir) return null

  if (!marcando) {
    return (
      <div>
        <Button variante="secondary" onClick={() => setMarcando(true)}>
          Marcar como suspeito
        </Button>
      </div>
    )
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        marcar()
      }}
      className="flex flex-col gap-3 rounded-input border border-linha p-3"
    >
      <Field label="Motivo (opcional)" erro={erro ?? undefined} dica="Ex.: mandou comprovante de Pix de outro dia. A equipe vê este texto no pedido e na conversa.">
        <Textarea value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={280} rows={3} autoFocus />
      </Field>
      <div className="flex gap-2">
        <Button type="submit" loading={atualizar.isPending}>
          Marcar como suspeito
        </Button>
        <Button
          type="button"
          variante="secondary"
          disabled={atualizar.isPending}
          onClick={() => {
            setMarcando(false)
            setTexto('')
            setErro(null)
          }}
        >
          Cancelar
        </Button>
      </div>
    </form>
  )
}

function Tile({ icone, rotulo, valor }: { icone: ReactNode; rotulo: string; valor: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 rounded-input border border-linha bg-papel-2 p-3">
      <span className="flex items-center gap-1 text-xs text-tinta-2">
        {icone}
        {rotulo}
      </span>
      <span className="text-base font-semibold text-tinta">{valor}</span>
    </div>
  )
}

function linhaEndereco(e: ClienteDetalhe['enderecos'][number]): string {
  const rua = [e.logradouro, e.numero].filter(Boolean).join(', ')
  const partes = [rua, e.complemento, e.bairro, [e.cidade, e.uf].filter(Boolean).join('/')].filter(
    (p): p is string => Boolean(p && p.length > 0),
  )
  return partes.join(' · ')
}

function EsqueletoDetalhe() {
  return (
    <div aria-busy="true" className="flex flex-col gap-5">
      <div className="flex items-start gap-3">
        <Skeleton className="size-12 flex-none rounded-full" />
        <div className="flex flex-1 flex-col gap-2">
          <Skeleton className="h-6 w-2/3" />
          <Skeleton className="h-4 w-1/3" />
        </div>
      </div>
      <Skeleton className="h-10 w-full" />
      <div className="grid grid-cols-3 gap-2.5">
        <Skeleton className="h-16" />
        <Skeleton className="h-16" />
        <Skeleton className="h-16" />
      </div>
      <Skeleton className="h-20" />
    </div>
  )
}
