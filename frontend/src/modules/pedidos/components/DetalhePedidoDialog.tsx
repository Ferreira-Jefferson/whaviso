import { Link } from 'react-router'
import { formatarCentavos, formatarData, formatarHora } from '@/shared/format'
import { useLojaAtiva, usePodeNaLojaAtiva } from '@/shared/tenant'
import { AlertaClienteSuspeito, Banner, Button, Dialog, ErrorState, Skeleton, TelefoneRevelavel } from '@/shared/ui'
import type { PedidoDetalheSaida } from '@/shared/contracts/_generated/pedidos'
import { usePedido } from '../api'
import { revelarTelefoneDoCliente } from '../api_manual'
import { BotaoImprimirComanda } from './BotaoImprimirComanda'
import { nomeDeQuemMarcou, ROTULO_ORIGEM, textoPagamento, trocoADevolver } from '../estados'
import { SinalEncomenda } from './SinalEncomenda'

interface Props {
  /** Id do pedido aberto; null = fechado. */
  pedidoId: string | null
  aoFechar: () => void
}

/** Ficha completa do pedido: o que a cozinha e o motoboy precisam ler sem adivinhar. */
export function DetalhePedidoDialog({ pedidoId, aoFechar }: Props) {
  const loja = useLojaAtiva()
  const consulta = usePedido(pedidoId)
  const p = consulta.data

  return (
    <Dialog
      aberto={pedidoId !== null}
      onFechar={aoFechar}
      titulo={p ? `Pedido ${p.codigo}${loja ? ` · ${loja.nome}` : ''}` : 'Pedido'}
      className="max-w-lg"
    >
      {pedidoId !== null && consulta.isPending && <Skeleton className="h-40 w-full" />}
      {pedidoId !== null && consulta.isError && <ErrorState aoTentarDeNovo={() => void consulta.refetch()} />}
      {p && <Ficha key={p.id} p={p} />}
      <div className="mt-5 grid gap-2">
        {p && <BotaoImprimirComanda pedidoId={p.id} />}
        <Button variante="secondary" className="w-full" onClick={aoFechar}>
          Fechar
        </Button>
      </div>
    </Dialog>
  )
}

function Ficha({ p }: { p: PedidoDetalheSaida }) {
  const podeRevelar = usePodeNaLojaAtiva('dados_sensiveis:revelar')
  // A tela /fiscal exige fiscal:ver; sem a permissão o atalho levaria a "Sem permissão".
  const podeFiscal = usePodeNaLojaAtiva('fiscal:ver')
  const troco = trocoADevolver(p)
  const entrega = p.modalidade === 'entrega'
  const ativos = p.itens.filter((i) => !i.cancelado)
  return (
    <div className="grid gap-4 text-[15px]">
      {p.cliente_suspeito && <AlertaClienteSuspeito motivo={p.cliente_suspeito_motivo} />}
      <p className="text-sm text-tinta-2">
        {ROTULO_ORIGEM[p.origem]} · {entrega ? 'Entrega' : 'Retirada'}
        {p.motoboy_nome ? ` · Motoboy ${p.motoboy_nome}` : ''}
      </p>

      {p.agendado_para && (
        <Banner tom="atencao">
          Encomenda para <b>{formatarData(p.agendado_para)}</b> às <b>{formatarHora(p.agendado_para)}</b>
        </Banner>
      )}

      <Secao titulo="Cliente">
        <p className="font-bold">{p.cliente?.nome ?? 'Cliente sem nome'}</p>
        {p.cliente?.telefone_mascarado && (
          <p className="text-tinta-2">
            <TelefoneRevelavel
              mascarado={p.cliente.telefone_mascarado}
              aoRevelar={() => revelarTelefoneDoCliente(p.cliente!.id)}
              podeRevelar={podeRevelar}
            />
          </p>
        )}
      </Secao>

      {entrega && (
        <Secao titulo="Endereço de entrega">
          {p.endereco ? (
            <>
              <p>
                {p.endereco.logradouro}
                {p.endereco.numero ? `, ${p.endereco.numero}` : ''}
                {p.endereco.complemento ? ` (${p.endereco.complemento})` : ''}
              </p>
              <p className="text-tinta-2">
                {linhaLocal(p.endereco)}
              </p>
              {p.endereco.referencia && <p className="text-tinta-2">Referência: {p.endereco.referencia}</p>}
            </>
          ) : (
            <p className="text-tinta-2">Sem endereço cadastrado.</p>
          )}
        </Secao>
      )}

      <Secao titulo="Itens">
        <ul className="grid gap-2">
          {ativos.map((it) => (
            <li key={it.id}>
              <div className="flex gap-2">
                <span className="font-bold tabular-nums">{it.quantidade}x</span>
                <span className="flex-1">{it.nome_snapshot}</span>
                <span className="tabular-nums">{formatarCentavos(it.total_centavos)}</span>
              </div>
              {it.opcoes.length > 0 && (
                <ul className="pl-7 text-sm text-tinta-2">
                  {it.opcoes.map((o) => (
                    <li key={o.id}>
                      {o.grupo_nome_snapshot}: {o.nome_snapshot}
                      {o.preco_centavos > 0 ? ` (+${formatarCentavos(o.preco_centavos)})` : ''}
                    </li>
                  ))}
                </ul>
              )}
              {it.observacao && <p className="pl-7 text-sm text-tinta-2">Obs.: {it.observacao}</p>}
            </li>
          ))}
        </ul>
      </Secao>

      {p.observacao && (
        <Secao titulo="Observação do pedido">
          <p>{p.observacao}</p>
        </Secao>
      )}

      {p.status !== 'rascunho' && podeFiscal && (
        <Secao titulo="Nota fiscal">
          <p className="text-sm text-tinta-2">
            Para pôr o CPF ou o CNPJ do comprador na nota, informe o documento no cadastro do cliente ou digite na hora de emitir.
          </p>
          <Link to="/fiscal" className="mt-1 inline-block text-sm font-medium text-salvia underline">
            Emitir nota deste pedido
          </Link>
        </Secao>
      )}

      <Secao titulo="Pagamento">
        <p className="font-bold">{textoPagamento(p, formatarCentavos)}</p>
        {troco != null && <p>Levar {formatarCentavos(troco)} de troco.</p>}
        <dl className="mt-2 grid grid-cols-[1fr_auto] gap-x-4 text-sm tabular-nums">
          <dt className="text-tinta-2">Itens</dt>
          <dd>{formatarCentavos(p.subtotal_centavos)}</dd>
          {entrega && (
            <>
              <dt className="text-tinta-2">Taxa de entrega</dt>
              <dd>{formatarCentavos(p.taxa_entrega_centavos)}</dd>
            </>
          )}
          <dt className="font-bold">Total</dt>
          <dd className="font-bold">{formatarCentavos(p.total_centavos)}</dd>
        </dl>
      </Secao>

      {entrega && p.fora_da_area && (
        <Banner tom="atencao">
          <b>Bairro fora das zonas de entrega.</b> A taxa de {formatarCentavos(p.taxa_entrega_centavos)} não veio de uma zona.
          Confira o endereço e combine a taxa com o cliente.
        </Banner>
      )}

      {p.agendado_para && <SinalEncomenda p={p} />}

      {(p.status === 'problema' || p.status === 'cancelado') && p.problema_motivo && (
        <Banner tom="erro">
          {p.status === 'cancelado' && (
            <span className="mr-2 inline-flex items-center rounded-pill bg-barro/15 px-2.5 py-0.5 text-xs font-bold text-barro">
              Cancelado
            </span>
          )}
          <b>{p.status === 'cancelado' ? 'Motivo do cancelamento' : 'Motivo do problema'}:</b> {p.problema_motivo}
          {(p.problema_por || p.problema_em) && (
            <span className="mt-1 block text-[13px]">
              {p.status === 'cancelado' ? 'Cancelado' : 'Marcado'}
              {p.problema_por ? ` por ${nomeDeQuemMarcou(p.problema_por)}` : ''}
              {p.problema_em ? ` em ${formatarData(p.problema_em)} às ${formatarHora(p.problema_em)}` : ''}
            </span>
          )}
        </Banner>
      )}
    </div>
  )
}

function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="mb-1 text-[11px] font-bold uppercase tracking-[0.06em] text-tinta-2">{titulo}</h3>
      {children}
    </section>
  )
}

const semAcento = (t: string): string => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase()

/** Bairro e cidade na mesma linha. Cidade igual ao bairro (dado do geocodificador) não repete. */
function linhaLocal(e: { bairro?: string | null; cidade?: string | null; uf?: string | null }): string {
  const bairro = e.bairro?.trim() || null
  const cidade = e.cidade?.trim() || null
  const cidadeRepete = !!bairro && !!cidade && semAcento(bairro) === semAcento(cidade)
  const cidadeTxt = cidade && !cidadeRepete ? (e.uf ? `${cidade}/${e.uf}` : cidade) : null
  return [bairro, cidadeTxt].filter(Boolean).join(' · ')
}
