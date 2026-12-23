// Emissao sob demanda: pedidos concluidos (entregues) que ainda nao tem NFC-e. A loja emite um a
// um ("Emitir NFC-e") ou, com a emissao automatica ligada, todos de uma vez ("Emitir pendentes").
// Se faltar dado fiscal em algum item, a api barra e explica (mensagem ja saneada).
import { useState } from 'react'
import { FileCheck2, Zap } from 'lucide-react'
import { ApiError } from '@/shared/api_client'
import { usePodeNaLojaAtiva } from '@/shared/tenant'
import { Button, Card, Input, MoneyText, Skeleton, useToast } from '@/shared/ui'
import { formatarDataHora } from '@/shared/format'
import type { PedidoEmissivelDto } from '@/shared/contracts/_generated/fiscal'
import { useEmitirAuto, useEmitirDocumento, useFiscalConfig, usePedidosEmissiveis } from '../api'

export function PedidosEmitir({ aoConfigurar }: { aoConfigurar?: () => void } = {}) {
  const config = useFiscalConfig()
  const podeConfigurar = usePodeNaLojaAtiva('fiscal:configurar')
  const emissiveis = usePedidosEmissiveis()
  const emitir = useEmitirDocumento()
  const auto = useEmitirAuto()
  const { mostrarToast } = useToast()
  // CPF/CNPJ do comprador por pedido (opcional): sem ele a nota sai sem identificar o consumidor.
  const [docs, setDocs] = useState<Record<string, string>>({})
  // Erro da última tentativa por pedido: fica na tela (o toast some) até a próxima tentativa.
  const [erros, setErros] = useState<Record<string, { texto: string; faltaDado: boolean }>>({})

  const cfg = config.data
  // Sem emissor ativo nao ha o que emitir: a secao fica fora do caminho.
  if (config.isSuccess && (!cfg?.configurada || !cfg.ativo)) {
    return (
      <Card className="mb-4 flex flex-col gap-2">
        <h2 className="text-lg text-salvia">Antes de emitir uma nota</h2>
        <p className="text-sm text-tinta-2">
          A nota fiscal sai por um serviço emissor contratado pela sua loja.{' '}
          {podeConfigurar
            ? 'Cadastre os dados dele (e o CNPJ da sua loja) na aba Emissor.'
            : 'Só o dono cadastra os dados do emissor. Peça ao dono para cadastrar.'}{' '}
          Depois disso, os pedidos entregues aparecem aqui para você emitir a nota, com o CPF ou o CNPJ do comprador.
        </p>
        {aoConfigurar && podeConfigurar && (
          <div>
            <Button variante="secondary" onClick={aoConfigurar}>
              Ir para o Emissor
            </Button>
          </div>
        )}
      </Card>
    )
  }
  if (!cfg) return null

  const lista = emissiveis.data ?? []

  async function emitirUm(p: PedidoEmissivelDto) {
    setErros((x) => Object.fromEntries(Object.entries(x).filter(([id]) => id !== p.pedido_id)))
    try {
      const digitado = (docs[p.pedido_id] ?? '').trim()
      const doc = await emitir.mutateAsync({
        pedido_id: p.pedido_id,
        tipo: 'nfce',
        ...(digitado ? { documento_comprador: digitado } : {}),
      })
      mostrarToast(
        doc.status === 'erro' ? `Pedido ${p.codigo}: ${doc.erro ?? 'não emitido'}` : `NFC-e do pedido ${p.codigo} solicitada.`,
        { tom: doc.status === 'erro' ? 'erro' : 'sucesso' },
      )
    } catch (e) {
      const texto = e instanceof ApiError ? e.message : 'Não foi possível emitir.'
      setErros((x) => ({
        ...x,
        [p.pedido_id]: { texto, faltaDado: e instanceof ApiError && e.code === 'itens_sem_dado_fiscal' },
      }))
      mostrarToast(texto, { tom: 'erro' })
    }
  }

  async function emitirPendentes() {
    try {
      const r = await auto.mutateAsync()
      mostrarToast(
        `Emissão automática: ${r.emitidos} emitida(s), ${r.pulados} pulada(s), ${r.com_erro} com erro.`,
        { tom: r.com_erro > 0 ? 'info' : 'sucesso' },
      )
    } catch (e) {
      mostrarToast(e instanceof ApiError ? e.message : 'Não foi possível emitir em lote.', { tom: 'erro' })
    }
  }

  if (emissiveis.isPending) return <Skeleton className="mb-4 h-24 w-full" />
  if (lista.length === 0) return null

  return (
    <Card className="mb-4 flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileCheck2 strokeWidth={1.75} className="size-5 text-salvia" aria-hidden />
          <h2 className="text-lg text-salvia">Pedidos a emitir</h2>
        </div>
        {cfg.auto_emitir && (
          <Button variante="secondary" loading={auto.isPending} onClick={() => void emitirPendentes()}>
            <Zap strokeWidth={1.75} className="size-4" aria-hidden />
            Emitir pendentes
          </Button>
        )}
      </div>
      <ul className="flex flex-col divide-y divide-linha">
        {lista.map((p) => (
          <li key={p.pedido_id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
            <div className="min-w-0">
              <span className="font-medium text-tinta">{p.codigo}</span>
              <span className="ml-2 text-xs text-tinta-2">{formatarDataHora(p.criado_em)}</span>
              {(p.cliente_nome || p.documento_resumo) && (
                <p className="text-xs text-tinta-2">
                  {[p.cliente_nome, p.documento_resumo ? `nota com ${p.documento_resumo} (do cadastro do cliente)` : null]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Input
                className="w-44"
                inputMode="numeric"
                placeholder={p.documento_resumo ? "Outro CPF/CNPJ (opcional)" : "CPF/CNPJ (opcional)"}
                aria-label={`CPF ou CNPJ do comprador do pedido ${p.codigo}`}
                value={docs[p.pedido_id] ?? ''}
                onChange={(e) => setDocs((d) => ({ ...d, [p.pedido_id]: e.target.value }))}
              />
              <MoneyText centavos={p.total_centavos} />
              <Button loading={emitir.isPending} onClick={() => void emitirUm(p)}>
                Emitir NFC-e
              </Button>
            </div>
            {erros[p.pedido_id] && (
              <p role="alert" className="w-full text-sm text-barro-texto">
                {erros[p.pedido_id]!.faltaDado
                  ? `${erros[p.pedido_id]!.texto.replace(/[\s.:;,]+$/, '')}. Cadastre esses dados na aba Itens desta página e tente de novo.`
                  : erros[p.pedido_id]!.texto}
              </p>
            )}
          </li>
        ))}
      </ul>
    </Card>
  )
}
