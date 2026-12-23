// Painel da comanda selecionada: itens lancados, total e as acoes (lancar item, fechar).
// Busca o detalhe por id (useComanda); loading/empty/error proprios. Ao fechar, avisa o pai
// para limpar a selecao. Fechar e pessimista (ConfirmDialog): a mesa volta a ficar livre.
import { useState } from 'react'
import { Plus, Receipt, X } from 'lucide-react'
import { ApiError } from '@/shared/api_client'
import {
  Banner, BotaoIcone, Button, Card, ConfirmDialog, EmptyState, ErrorState, Field, LinkTexto, Select, Skeleton, useToast,
} from '@/shared/ui'
import { formatarCentavos, formatarHora, OPCOES_FORMA_PAGAMENTO, type FormaPagamentoChave } from '@/shared/format'
import { useComanda, useFecharComanda } from '../api'

interface Props {
  comandaId: string
  aoLancarItem: () => void
  aoFechada: () => void
  /** Fecha o painel sem encerrar a comanda (volta a grade no mobile). */
  aoVoltar: () => void
}

type Forma = FormaPagamentoChave

export function ComandaPanel({ comandaId, aoLancarItem, aoFechada, aoVoltar }: Props) {
  const comanda = useComanda(comandaId)
  const fechar = useFecharComanda()
  const { mostrarToast } = useToast()
  const [confirmando, setConfirmando] = useState(false)
  // Sem caixa aberto a comanda não fecha: o aviso fica no diálogo, com atalho para abrir o caixa.
  const [semCaixa, setSemCaixa] = useState(false)
  const [formaPagamento, setFormaPagamento] = useState<Forma>('dinheiro')

  function confirmarFechar() {
    fechar.mutate(
      { id: comandaId, body: { forma_pagamento: formaPagamento } },
      {
        onSuccess: () => {
          setConfirmando(false)
          aoFechada()
        },
        onError: (e) => {
          if (e instanceof ApiError && e.code === 'caixa_fechado') {
            setSemCaixa(true)
            return
          }
          setConfirmando(false)
          mostrarToast(e instanceof ApiError ? e.message : 'Não foi possível fechar a comanda.', { tom: 'erro' })
        },
      },
    )
  }

  const c = comanda.data

  return (
    <Card como="section" aria-label="Comanda aberta" className="flex flex-col gap-4 bg-papel-2 p-4 md:sticky md:top-[76px]">
      <header className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-display text-lg font-semibold text-salvia">
            {c ? `Comanda - ${c.mesa_nome}` : 'Comanda'}
          </h2>
          {c && <p className="mt-0.5 text-xs text-tinta-2">Aberta às {formatarHora(c.aberta_em)}</p>}
        </div>
        <BotaoIcone rotulo="Fechar painel" onClick={aoVoltar} className="hover:bg-cartao md:hidden">
          <X strokeWidth={1.75} className="size-4" aria-hidden />
        </BotaoIcone>
      </header>

      {comanda.isPending && (
        <div aria-busy="true" aria-label="Carregando comanda" className="grid gap-2.5">
          <Skeleton className="h-6" />
          <Skeleton className="h-6" />
          <Skeleton className="h-6 w-1/2" />
        </div>
      )}

      {comanda.isError && <ErrorState aoTentarDeNovo={() => void comanda.refetch()} />}

      {comanda.isSuccess && c && (
        <>
          {c.observacoes && <p className="rounded-input bg-cartao px-3 py-2 text-sm text-tinta-2">{c.observacoes}</p>}

          {c.itens.length === 0 ? (
            <EmptyState
              className="px-4 py-8"
              icone={<Receipt className="size-6" aria-hidden />}
              titulo="Nenhum item lançado ainda."
              descricao='Use "Lançar item" para começar a comanda.'
            />
          ) : (
            <ul className="grid gap-1.5">
              {c.itens.map((item) => (
                <li
                  key={item.id}
                  className="flex items-baseline justify-between gap-3 rounded-input bg-cartao px-3 py-2.5 text-sm"
                >
                  <span className="min-w-0 flex-1">
                    <span className="font-medium tabular-nums text-tinta">{item.quantidade}x</span>{' '}
                    <span className="text-tinta">{item.nome_item}</span>
                    {item.opcoes.length > 0 && (
                      <span className="block text-xs text-tinta-2">{item.opcoes.map((o) => o.nome).join(', ')}</span>
                    )}
                    <span className="block text-xs text-tinta-2">{formatarCentavos(item.preco_unitario_centavos)} cada</span>
                  </span>
                  <span className="flex-none font-semibold tabular-nums text-tinta">{formatarCentavos(item.total_centavos)}</span>
                </li>
              ))}
            </ul>
          )}

          <div className="flex items-center justify-between border-t border-linha pt-3">
            <span className="text-sm text-tinta-2">Total</span>
            <span className="font-display text-xl font-semibold tabular-nums text-salvia">
              {formatarCentavos(c.total_centavos)}
            </span>
          </div>

          <div className="flex flex-col gap-2">
            <Button onClick={aoLancarItem}>
              <Plus strokeWidth={1.75} className="size-4" aria-hidden />
              Lançar item
            </Button>
            <Button variante="secondary" onClick={() => setConfirmando(true)} disabled={fechar.isPending}>
              Fechar comanda
            </Button>
          </div>
        </>
      )}

      <ConfirmDialog
        aberto={confirmando}
        titulo="Fechar esta comanda?"
        textoConfirmar="Fechar comanda"
        textoCancelar="Voltar"
        carregando={fechar.isPending}
        onConfirmar={confirmarFechar}
        onCancelar={() => {
          setConfirmando(false)
          setSemCaixa(false)
        }}
      >
        <div className="flex flex-col gap-3">
          <p>A comanda será encerrada e a mesa volta a ficar livre. O recebimento entra no caixa aberto.</p>
          {semCaixa && (
            <Banner tom="erro">
              Não há caixa aberto. Abra o caixa e volte aqui para fechar a comanda.{' '}
              <LinkTexto para="/caixa" tom="atual">
                Abrir o caixa
              </LinkTexto>
            </Banner>
          )}
          <Field label="Forma de pagamento">
            <Select
              value={formaPagamento}
              onChange={(v) => setFormaPagamento(v as Forma)}
              options={OPCOES_FORMA_PAGAMENTO}
            />
          </Field>
        </div>
      </ConfirmDialog>
    </Card>
  )
}
