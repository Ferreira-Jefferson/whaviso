// Card de um pedido PRONTO para sair (sem corrida): codigo, destino, valor do motoboy e as acoes:
// marcar para montar uma corrida, atribuir motoboy e, com motoboy atribuido, "Saiu para entrega".
// Retirada pronta usa o mesmo card com a acao "Cliente retirou". Endereco so em resumo/bairro, sem telefone nem nome do cliente.
import { useState } from 'react'
import { Banknote, MapPin, ShoppingBag } from 'lucide-react'
import { formatarCentavos, formatarHora } from '@/shared/format'
import { Badge, Button, Card, Select, cn } from '@/shared/ui'
import { motoboysDasLojas, type MotoboyCarga, type PedidoPronto } from '../api'
import { ROTULO_ORIGEM, ROTULO_STATUS_PEDIDO, exigeConfirmarForaDaArea, textoPagamento, trocoALevar } from '../estados'

interface Props {
  pedido: PedidoPronto
  motoboys: ReadonlyArray<MotoboyCarga>
  selecionado: boolean
  aoAlternar: () => void
  aoAtribuir: (motoboyId: string) => void
  atribuindo: boolean
  aoSair: () => void
  /** Saída por entregador de aplicativo: dispensa o motoboy. */
  aoSairPorAplicativo?: () => void
  saindo: boolean
  /** Retirada pronta: sem motoboy nem corrida, so "Cliente retirou". */
  retirada?: boolean
  /** Nome da loja, mostrado só quando a conta tem mais de uma (os códigos repetem entre lojas). */
  lojaNome?: string
  /** Abre o ajuste de taxa e valor do motoboy (só para entrega fora da área). */
  aoAjustarEntrega?: () => void
}

export function PedidoProntoCard({ pedido, motoboys, selecionado, aoAlternar, aoAtribuir, atribuindo, aoSair, aoSairPorAplicativo, saindo, retirada = false, lojaNome, aoAjustarEntrega }: Props) {
  const [motoboyId, setMotoboyId] = useState('')
  const temMotoboy = pedido.motoboy_id !== null
  const destino = [pedido.endereco.resumo, pedido.endereco.bairro].filter(Boolean).join(' · ')
  const troco = trocoALevar(pedido)
  const semTaxa = exigeConfirmarForaDaArea(pedido)
  const seloPix = pedido.pago_online ? 'Pix pago' : pedido.forma_pagamento === 'pix' ? 'Pix a confirmar' : null

  return (
    <Card className={cn('flex flex-col gap-3 p-4', selecionado && 'border-salvia ring-1 ring-salvia')}>
      <div className="flex items-start justify-between gap-3">
        <label className="flex min-w-0 cursor-pointer items-start gap-3">
          {!retirada && <input
            type="checkbox"
            checked={selecionado}
            onChange={aoAlternar}
            className="mt-1 size-5 flex-none accent-salvia"
            aria-label={`Selecionar pedido ${pedido.codigo} para montar corrida`}
          />}
          <span className="flex min-w-0 flex-col gap-1">
            <span className="flex flex-wrap items-center gap-2 text-base font-medium text-tinta">
              Pedido {pedido.codigo}
              <Badge tom="marca">{ROTULO_STATUS_PEDIDO[pedido.status]}</Badge>
              <Badge tom="neutro">{ROTULO_ORIGEM[pedido.origem]}</Badge>
              {!retirada && pedido.fora_da_area && <Badge tom="atencao">Fora da área</Badge>}
            </span>
            {(lojaNome || pedido.cliente_nome) && (
              <span className="text-sm text-tinta-2">{[lojaNome, pedido.cliente_nome].filter(Boolean).join(' · ')}</span>
            )}
            {retirada ? (
              <span className="flex items-start gap-1 text-sm text-tinta-2">
                <ShoppingBag className="mt-0.5 size-3.5 flex-none" aria-hidden />
                <span>Retirada no balcão</span>
              </span>
            ) : (
              <span className="flex items-start gap-1 text-sm text-tinta-2">
                <MapPin className="mt-0.5 size-3.5 flex-none" aria-hidden />
                <span className="min-w-0 break-words">{destino || 'Endereço não informado'}</span>
              </span>
            )}
          </span>
        </label>
        <span className="tabular flex-none text-sm font-medium text-tinta">{formatarCentavos(pedido.total_centavos)}</span>
      </div>

      <p className="flex gap-1.5 text-sm font-medium text-tinta">
        <Banknote className="mt-0.5 size-3.5 flex-none text-tinta-2" aria-hidden />
        <span>
          {textoPagamento(pedido, formatarCentavos)}
          {seloPix && <Badge tom={pedido.pago_online ? 'sucesso' : 'atencao'} className="ml-1.5">{seloPix}</Badge>}
          {troco != null && <span className="font-bold text-ambar"> (levar {formatarCentavos(troco)} de troco)</span>}
        </span>
      </p>

      <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-tinta-2">
        {!retirada && <span>Zona: {pedido.zona_nome ?? 'sem zona'}</span>}
        {!retirada && <span className="tabular">Taxa de entrega: {formatarCentavos(pedido.taxa_entrega_centavos)}</span>}
        {!retirada && pedido.valor_motoboy_centavos > 0 && <span className="tabular">Motoboy recebe: {formatarCentavos(pedido.valor_motoboy_centavos)}</span>}
        <span>Pedido às {formatarHora(pedido.criado_em)}</span>
      </p>

      {!retirada && pedido.fora_da_area && (
        <p className="text-xs font-medium text-ambar">
          {semTaxa
            ? 'Fora da área de entrega e sem taxa. Combine a taxa com o cliente ou confirme ao sair.'
            : 'Fora da área de entrega, com taxa definida.'}
        </p>
      )}
      {!retirada && pedido.fora_da_area && aoAjustarEntrega && (
        <div className="flex">
          <Button variante="secondary" onClick={aoAjustarEntrega}>Definir taxa e valor do motoboy</Button>
        </div>
      )}

      {retirada ? (
        <div className="flex">
          <Button loading={saindo} onClick={aoSair}>
            Cliente retirou
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {temMotoboy && <p className="text-sm text-tinta-2">Motoboy: {pedido.motoboy_nome}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <Select
              className="min-w-0 flex-1 basis-44"
              ariaLabel={`Motoboy para o pedido ${pedido.codigo}`}
              value={motoboyId}
              onChange={setMotoboyId}
              options={[
                { value: '', label: temMotoboy ? 'Trocar motoboy' : 'Escolher motoboy' },
                ...motoboysDasLojas(motoboys, [pedido.loja_id]).map((m) => ({ value: m.id, label: m.nome })),
              ]}
            />
            <Button variante="secondary" disabled={motoboyId === ''} loading={atribuindo} onClick={() => aoAtribuir(motoboyId)}>
              Atribuir
            </Button>
            <Button disabled={!temMotoboy} loading={saindo} onClick={aoSair}>
              Saiu para entrega
            </Button>
            {aoSairPorAplicativo && (
              <Button variante="secondary" disabled={saindo} onClick={aoSairPorAplicativo}>
                Saiu por aplicativo
              </Button>
            )}
          </div>
          {!temMotoboy && (
            <p className="text-xs text-tinta-2">
              Atribua um motoboy para o pedido sair. Se um entregador de aplicativo vai levar, use "Saiu por aplicativo":
              não precisa cadastrar motoboy e não gera repasse.
            </p>
          )}
        </div>
      )}
    </Card>
  )
}
