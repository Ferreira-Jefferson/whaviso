// Canais externos de pedidos (/canais): conectar iFood e outros (credencial write-only),
// sincronizar e ver os pedidos ja importados. O provedor real pode ainda nao estar integrado:
// nesse caso a sincronizacao avisa em vez de falhar.
import { useState } from 'react'
import { Inbox } from 'lucide-react'
import {
  Badge,
  Banner,
  EmptyState,
  ErrorState,
  MoneyText,
  PageHeader,
  SectionHeader,
  Skeleton,
  TableResponsive,
  type ColunaTabela,
} from '@/shared/ui'
import { formatarDataHora } from '@/shared/format'
import { useTituloComLoja } from '@/shared/tenant'
import { usePedidosDosCanais, useCanais, usePodeNaLojaAtiva } from '../api'
import { CANAIS } from '../estados'
import { CardCanal } from '../components/CardCanal'
import { ConectarCanalDialog } from '../components/ConectarCanalDialog'

type PedidoCanal = NonNullable<ReturnType<typeof usePedidosDosCanais>['data']>[number]

const COLUNAS: ColunaTabela<PedidoCanal>[] = [
  { chave: 'codigo', titulo: 'Pedido', principal: true, render: (p) => <span className="font-medium text-tinta">{p.codigo}</span> },
  { chave: 'externo', titulo: 'Código no canal', render: (p) => <span className="tabular">{p.id_externo}</span> },
  { chave: 'total', titulo: 'Total', alinhar: 'direita', render: (p) => <MoneyText centavos={p.total_centavos} /> },
  { chave: 'quando', titulo: 'Recebido em', render: (p) => formatarDataHora(p.criado_em) },
]

export default function Canais() {
  const [conectando, setConectando] = useState<(typeof CANAIS)[number] | null>(null)
  const canais = useCanais()
  const pedidos = usePedidosDosCanais()
  // Conectar e trocar credencial são só do dono (a api devolve 403 para a gerente).
  const permissaoConfigurar = usePodeNaLojaAtiva('canais:configurar')
  const titulo = useTituloComLoja('Canais de pedidos')

  return (
    <div className="animate-rise">
      <PageHeader
        titulo={titulo}
        descricao="Traga os pedidos do iFood e de outros canais para o mesmo painel."
      />

      <Banner tom="info" className="mb-5">
        A integração com cada canal só funciona depois que o Whaviso a libera para a sua conta. Até lá, nada é guardado
        nem importado. Se ao conectar aparecer "recurso não ativado", a integração ainda não foi liberada: fale com o
        suporte do Whaviso.
        {permissaoConfigurar === false && ' Só o dono da conta conecta ou troca a credencial de um canal.'}
      </Banner>

      {canais.isPending && (
        <div className="grid gap-4 md:grid-cols-2" aria-busy="true" aria-label="Carregando canais">
          {[0, 1].map((i) => (
            <div key={i} className="flex flex-col gap-4 rounded-card border border-linha bg-cartao p-5">
              <div className="flex items-start gap-3">
                <Skeleton className="size-10 flex-none rounded-full" />
                <div className="flex flex-col gap-2">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-44" />
                </div>
              </div>
              <Skeleton className="h-px w-full" />
              <Skeleton className="h-9 w-full" />
            </div>
          ))}
        </div>
      )}
      {canais.isError && <ErrorState aoTentarDeNovo={() => void canais.refetch()} />}
      {canais.isSuccess && (
        <div className="grid gap-4 md:grid-cols-2">
          {CANAIS.map((info) => (
            <CardCanal
              key={info.canal}
              info={info}
              estado={canais.data.find((c) => c.canal === info.canal)}
              aoConectar={permissaoConfigurar === true ? () => setConectando(info) : undefined}
            />
          ))}
        </div>
      )}

      <section className="mt-10">
        <SectionHeader
          titulo="Pedidos importados"
          meta={
            pedidos.isSuccess && pedidos.data.length > 0 ? <Badge tom="neutro">{pedidos.data.length}</Badge> : undefined
          }
          className="mb-4 border-b border-linha pb-2"
        />
        {pedidos.isPending && <Skeleton className="h-24 w-full" />}
        {pedidos.isError && <ErrorState aoTentarDeNovo={() => void pedidos.refetch()} />}
        {pedidos.isSuccess && pedidos.data.length === 0 && (
          <EmptyState
            icone={<Inbox className="size-7" aria-hidden />}
            titulo="Nenhum pedido importado"
            descricao="Os pedidos dos canais conectados aparecem aqui depois da sincronização."
          />
        )}
        {pedidos.isSuccess && pedidos.data.length > 0 && (
          <TableResponsive
            legenda="Pedidos importados dos canais"
            colunas={COLUNAS}
            linhas={pedidos.data}
            chaveLinha={(p) => `${p.id_externo}`}
          />
        )}
      </section>

      <ConectarCanalDialog
        canal={conectando}
        atual={conectando ? canais.data?.find((c) => c.canal === conectando.canal) : undefined}
        onFechar={() => setConectando(null)}
      />
    </div>
  )
}
