// Página pública do motoboy (/motoboy/:token): a corrida em andamento (endereço, referência e troco), as
// entregas da semana e o acerto. Depois da entrega, o endereço e o troco somem. Sem login: o link
// é o acesso. Feita para o celular. Link errado, expirado ou cancelado mostra a mesma mensagem.
import { useParams } from 'react-router'
import { ApiError } from '@/shared/api_client'
import { Banner, Card, Skeleton } from '@/shared/ui'
import { brl, dataHoraPtBR, dataPtBR, ROTULO_FORMA_PAGAMENTO, type FormaPagamentoChave } from '@/shared/format'
import { useLinkPublico } from '../api'

export default function MotoboyPublico() {
  const { token = '' } = useParams()
  const q = useLinkPublico(token)

  if (q.isPending) {
    return <Tela><Skeleton className="h-40 w-full" /></Tela>
  }
  if (q.isError) {
    const invalido = q.error instanceof ApiError && (q.error.status === 404 || q.error.status === 400)
    return (
      <Tela>
        <Banner tom="erro">
          {invalido
            ? 'Este link não funciona mais. Peça um link novo para a loja.'
            : 'Não foi possível abrir agora. Tente de novo em instantes.'}
        </Banner>
      </Tela>
    )
  }

  const d = q.data
  const a = d.acerto
  // Soma do dinheiro que cada parada já traz pronto da api.
  const dinheiroComOMotoboy = d.em_andamento.reduce((s, c) => s + c.dinheiro_com_motoboy_centavos, 0)
  return (
    <Tela>
      <header>
        <p className="text-xs text-tinta-2">{d.loja_nome}</p>
        <h1 className="text-xl font-semibold text-tinta">Olá, {d.motoboy_nome}</h1>
        <p className="text-sm text-tinta-2">
          Semana de {dataPtBR(d.de)} a {dataPtBR(d.ate)}
        </p>
      </header>

      {d.em_andamento.length > 0 && (
        <section aria-label="Corrida em andamento" className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold text-tinta">Corrida em andamento</h2>
          {dinheiroComOMotoboy > 0 && (
            <p className="text-sm font-medium text-tinta">
              Dinheiro a devolver à loja no fim: {brl(dinheiroComOMotoboy)}
            </p>
          )}
          <ul className="flex flex-col gap-2">
            {d.em_andamento.map((c) => (
              <li key={c.codigo}>
                <Card className="flex flex-col gap-1 p-3">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-medium text-tinta">
                      Pedido {c.codigo}
                      {c.problema && <span className="ml-2 text-xs font-semibold text-barro-texto">Com problema, fale com a loja</span>}
                    </p>
                    {c.valor_centavos !== null && (
                      <p className="text-sm font-semibold text-tinta">{brl(c.valor_centavos)}</p>
                    )}
                  </div>
                  <p className="text-sm text-tinta">
                    {c.endereco ?? 'Sem endereço'}
                    {c.bairro ? ` · ${c.bairro}` : ''}
                  </p>
                  {c.referencia && <p className="text-xs text-tinta-2">Referência: {c.referencia}</p>}
                  <p className="text-xs text-tinta-2">Total do pedido: {brl(c.total_centavos)}</p>
                  <p className="text-xs text-tinta-2">{pagamentoDaCorrida(c)}</p>
                </Card>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Card className="flex flex-col gap-2 p-4" aria-label="Acerto da semana">
        <h2 className="text-sm font-semibold text-tinta">Acerto da semana</h2>
        <p className="text-3xl font-semibold text-tinta">{brl(a.a_pagar_centavos)}</p>
        <p className="text-sm text-tinta-2">
          {a.pago ? 'Semana paga.' : 'A pagar nesta semana.'} {a.qtd_entregas} {a.qtd_entregas === 1 ? 'entrega' : 'entregas'}.
        </p>
        <dl className="flex flex-col gap-1 text-sm text-tinta-2">
          <Linha rotulo="Entregas" valor={brl(a.entregas_centavos)} />
          {a.fixo_centavos > 0 && <Linha rotulo="Valor fixo" valor={brl(a.fixo_centavos)} />}
          {a.ajustes_centavos !== 0 && <Linha rotulo="Ajustes" valor={brl(a.ajustes_centavos)} />}
          <Linha rotulo="Total da semana" valor={brl(a.total_centavos)} forte />
        </dl>
        {a.pagamentos.length > 0 && (
          <ul className="mt-1 flex flex-col gap-1 border-t border-linha pt-2 text-xs text-tinta-2">
            {a.pagamentos.map((p) => (
              <li key={`${p.periodo_inicio}-${p.pago_em}`}>
                Pago {brl(p.total_pago_centavos)} em {dataHoraPtBR(p.pago_em)} ({dataPtBR(p.periodo_inicio)} a {dataPtBR(p.periodo_fim)})
              </li>
            ))}
          </ul>
        )}
      </Card>

      <section aria-label="Entregas da semana" className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold text-tinta">Entregas da semana</h2>
        {d.entregas.length === 0 ? (
          <p className="text-sm text-tinta-2">Nenhuma entrega nesta semana.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {d.entregas.map((e) => (
              <li key={`${e.codigo}-${e.data}-${e.hora}`}>
                <Card className="flex items-center justify-between gap-3 p-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-tinta">Pedido {e.codigo}</p>
                    <p className="text-xs text-tinta-2">
                      {dataPtBR(e.data)} às {e.hora}
                      {e.bairro ? ` · ${e.bairro}` : ''}
                    </p>
                    {!e.conta && <p className="text-xs text-barro-texto">Estornada: não entra no acerto.</p>}
                    {e.conta && e.valor_centavos === 0 && a.regime_pagamento !== 'fixo' && (
                      <p className="text-xs text-tinta-2">
                        Sem taxa: esta entrega ficou fora da área da loja. Fale com a loja se ela deve pagar.
                      </p>
                    )}
                  </div>
                  <p className={e.conta ? 'text-sm font-semibold text-tinta' : 'text-sm text-tinta-2 line-through'}>
                    {brl(e.valor_centavos)}
                  </p>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="text-xs text-tinta-2">Este link vale até {dataHoraPtBR(d.expira_em)}.</p>
    </Tela>
  )
}

// O troco e o fiado vêm prontos da api (situacao_pagamento, troco_centavos): aqui só se escreve a frase.
function pagamentoDaCorrida(c: { situacao_pagamento: string; forma_pagamento: FormaPagamentoChave | null; total_centavos: number; troco_para_centavos: number | null; troco_centavos: number | null }): string {
  if (c.situacao_pagamento === 'fiado') return 'Fiado (paga depois): não cobrar na porta.'
  if (c.forma_pagamento === 'dinheiro') {
    if (c.troco_para_centavos !== null && c.troco_centavos !== null) {
      return `Dinheiro, troco para ${brl(c.troco_para_centavos)}: cobre ${brl(c.total_centavos)} e devolva ${brl(c.troco_centavos)} de troco.`
    }
    return `Dinheiro, sem troco: cobre ${brl(c.total_centavos)}.`
  }
  if (c.forma_pagamento === 'credito' || c.forma_pagamento === 'debito') {
    return `${ROTULO_FORMA_PAGAMENTO[c.forma_pagamento]} na entrega: cobre ${brl(c.total_centavos)} na maquininha.`
  }
  if (c.forma_pagamento === 'pix') return ROTULO_FORMA_PAGAMENTO.pix
  return 'Combine com a loja'
}

function Linha({ rotulo, valor, forte }: { rotulo: string; valor: string; forte?: boolean }) {
  return (
    <div className={`flex justify-between ${forte ? 'font-semibold text-tinta' : ''}`}>
      <dt>{rotulo}</dt>
      <dd>{valor}</dd>
    </div>
  )
}

function Tela({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 px-4 py-6">{children}</main>
}
