import { useState } from 'react'
import { ApiError } from '@/shared/api_client'
import { formatarCentavos } from '@/shared/format'
import { Button, MoneyInput, Select, useToast } from '@/shared/ui'
import type { PedidoDetalheSaida } from '@/shared/contracts/_generated/pedidos'
import type { PagamentoSaida } from '@/shared/contracts/_generated/pagamentos'
import { useCobrarPixDoPedido, useModoPix, useRegistrarSinal } from '../api'
import { useRegrasEncomenda } from '../api_manual'
import { ROTULO_PAGAMENTO, saldoDoPedido, sinalDaEncomenda } from '../estados'

type FormaSinal = keyof typeof ROTULO_PAGAMENTO
const OPCOES_FORMA_SINAL = (Object.keys(ROTULO_PAGAMENTO) as FormaSinal[]).map((k) => ({ value: k, label: ROTULO_PAGAMENTO[k] }))

/**
 * Sinal da encomenda. A loja escolhe se pede sinal (percentual na configuração de encomendas);
 * sem percentual, cobrar por Pix é opcional e cobra o que falta do total. Com percentual, o Pix
 * cobra o sinal e o restante fica para a entrega ou a retirada.
 */
export function SinalEncomenda({ p }: { p: PedidoDetalheSaida }) {
  const registrar = useRegistrarSinal()
  const cobrar = useCobrarPixDoPedido()
  const regras = useRegrasEncomenda(true)
  const modoPix = useModoPix().data
  const { mostrarToast } = useToast()
  const [valor, setValor] = useState<number | null>(p.sinal_centavos > 0 ? p.sinal_centavos : null)
  const [forma, setForma] = useState<FormaSinal>('dinheiro')
  const [erro, setErro] = useState<string | null>(null)
  const [pix, setPix] = useState<PagamentoSaida | null>(null)
  const falta = saldoDoPedido(p.total_centavos, p.sinal_centavos, p.status)
  const pct = regras.data?.agendamento.sinal_percentual ?? null
  const pedeSinal = pct != null && pct > 0
  const sinalAlvo = pedeSinal ? sinalDaEncomenda(p.total_centavos, pct) : 0
  const faltaDoSinal = Math.max(0, sinalAlvo - p.sinal_centavos)

  function salvar() {
    setErro(null)
    registrar.mutate(
      { id: p.id, sinal_centavos: valor ?? 0, sinal_forma: forma },
      {
        onSuccess: () => mostrarToast('Sinal registrado.', { tom: 'sucesso' }),
        onError: (e) => setErro(e instanceof ApiError ? e.message : 'Não foi possível registrar o sinal.'),
      },
    )
  }

  function cobrarPix(modo: 'automatico' | 'total') {
    setErro(null)
    setPix(null)
    cobrar.mutate(
      { id: p.id, modo },
      {
        onSuccess: (pag) => setPix(pag),
        onError: (e) => setErro(e instanceof ApiError ? e.message : 'Não foi possível gerar o Pix.'),
      },
    )
  }

  async function copiar() {
    if (!pix?.br_code) return
    try {
      await navigator.clipboard.writeText(pix.br_code)
      mostrarToast('Código Pix copiado.', { tom: 'sucesso' })
    } catch {
      mostrarToast('Não foi possível copiar. Selecione o texto e copie manualmente.', { tom: 'erro' })
    }
  }

  return (
    <section>
      <h3 className="mb-1 text-[11px] font-bold uppercase tracking-[0.06em] text-tinta-2">Sinal da encomenda</h3>
      <p>
        Sinal pago: <b>{formatarCentavos(p.sinal_centavos)}</b> · Falta receber: <b>{formatarCentavos(falta)}</b>
      </p>
      <p className="mt-1 text-sm text-tinta-2">
        {pedeSinal
          ? `A loja pede ${pct}% de sinal (${formatarCentavos(sinalAlvo)}). O restante fica para a entrega ou a retirada.`
          : 'Esta loja não pede sinal. Se quiser, você pode cobrar por Pix mesmo assim.'}
      </p>

      {falta > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {pedeSinal && (
            <Button variante="primary" loading={cobrar.isPending} onClick={() => cobrarPix('automatico')}>
              {faltaDoSinal > 0
                ? `Cobrar sinal de ${formatarCentavos(faltaDoSinal)} por Pix`
                : `Cobrar o restante de ${formatarCentavos(falta)} por Pix`}
            </Button>
          )}
          {pedeSinal && faltaDoSinal > 0 && (
            <Button variante="secondary" loading={cobrar.isPending} onClick={() => cobrarPix('total')}>
              {`Cobrar tudo (${formatarCentavos(falta)}) por Pix`}
            </Button>
          )}
          {!pedeSinal && (
            <Button variante="secondary" loading={cobrar.isPending} onClick={() => cobrarPix('total')}>
              {`Cobrar ${formatarCentavos(falta)} por Pix`}
            </Button>
          )}
        </div>
      )}

      {pix?.br_code && (
        <div className="mt-2 grid gap-1 text-sm">
          <p>
            Pix de <b>{formatarCentavos(pix.valor_centavos)}</b> gerado. Envie o código para o cliente pagar.
          </p>
          <textarea
            readOnly
            aria-label="Código Pix copia e cola"
            value={pix.br_code}
            rows={3}
            className="w-full rounded-md border border-linha p-2 font-mono text-xs"
          />
          <Button variante="secondary" onClick={() => void copiar()}>
            Copiar código
          </Button>
          <p className="text-tinta-2">
            {modoPix === 'intermediado'
              ? 'O Whaviso concilia sozinho: quando o cliente pagar, o valor entra como sinal. Não precisa marcar como pago.'
              : modoPix === 'chave_propria'
                ? 'Quando o Pix cair, marque como pago em Pagamentos. O valor entra como sinal.'
                : 'Acompanhe o pagamento em Pagamentos. O valor entra como sinal.'}
          </p>
        </div>
      )}

      <div className="mt-3 flex items-end gap-2">
        <label className="grid flex-1 gap-1 text-sm text-tinta-2">
          Valor do sinal recebido
          <MoneyInput value={valor} onChange={setValor} aria-label="Valor do sinal recebido" className="min-h-11" />
        </label>
        <label className="grid gap-1 text-sm text-tinta-2">
          Forma do sinal
          <Select ariaLabel="Forma do sinal" value={forma} onChange={setForma} options={OPCOES_FORMA_SINAL} />
        </label>
        {/* Sem o mousedown, o clique tira o foco do campo: o eco "Vale R$" some, a linha encolhe, o botão
            sobe e o primeiro clique se perde (patricia-r7v-16). */}
        <Button variante="secondary" loading={registrar.isPending} onMouseDown={(e) => e.preventDefault()} onClick={salvar}>
          Salvar sinal
        </Button>
      </div>
      {erro && (
        <p role="alert" className="mt-2 text-barro">
          {erro}
        </p>
      )}
    </section>
  )
}
