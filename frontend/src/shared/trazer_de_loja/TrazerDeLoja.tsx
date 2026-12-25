// Botão "Trazer de outra loja" e a janela dele. A pessoa escolhe de qual loja vem e o que vem; o destino
// é sempre a loja aberta, escrita na janela. Some para quem tem uma loja só ou não pode mudar o cadastro.
import { useState } from 'react'
import { Copy } from 'lucide-react'
import { useTenant, usePermissoesDaLojaAtiva } from '@/shared/tenant'
import { Banner, Button, CaixaMarcar, Dado, Dialog, Field, Select } from '@/shared/ui'
import { useTrazerDeLoja } from './api'
import { AREAS, textoResultado, type AreaTrazer } from './areas'

const TODAS: readonly AreaTrazer[] = ['cardapio', 'entrega', 'motoboys', 'pessoas']

interface Props {
  /** O que esta tela oferece. Sem a prop, oferece tudo. */
  areas?: readonly AreaTrazer[]
  className?: string
}

export function TrazerDeLoja({ areas = TODAS, className }: Props) {
  const { lojas, lojaAtiva } = useTenant()
  const permissoes = usePermissoesDaLojaAtiva()
  const [aberto, setAberto] = useState(false)
  const origens = lojas.filter((l) => l.id !== lojaAtiva?.id && l.ativo !== false)
  const liberadas = areas.filter((a) => permissoes?.has(AREAS[a].permissao))
  if (!lojaAtiva || origens.length === 0 || liberadas.length === 0) return null

  return (
    <>
      <Button type="button" variante="secondary" className={className} onClick={() => setAberto(true)}>
        <Copy strokeWidth={1.75} className="size-4" aria-hidden />
        Trazer de outra loja
      </Button>
      {aberto && <Janela origens={origens} destino={lojaAtiva} areas={liberadas} aoFechar={() => setAberto(false)} />}
    </>
  )
}

interface JanelaProps {
  origens: ReadonlyArray<{ id: string; nome: string }>
  destino: { id: string; nome: string }
  areas: readonly AreaTrazer[]
  aoFechar: () => void
}

function Janela({ origens, destino, areas, aoFechar }: JanelaProps) {
  // Com mais de uma origem, a pessoa escolhe: vir marcada traria o cadastro da loja errada sem ela notar.
  const [origemId, setOrigemId] = useState(origens.length === 1 ? origens[0]!.id : '')
  const [marcadas, setMarcadas] = useState<ReadonlySet<AreaTrazer>>(new Set(areas))
  const trazer = useTrazerDeLoja()
  const origem = origens.find((l) => l.id === origemId)
  const escolhidas = areas.filter((a) => marcadas.has(a))
  const unica = areas.length === 1 ? areas[0]! : null

  const alternar = (a: AreaTrazer, marcar: boolean) =>
    setMarcadas((s) => new Set(marcar ? [...s, a] : [...s].filter((x) => x !== a)))

  return (
    <Dialog
      aberto
      // Enquanto grava, não fecha: a pessoa sairia sem saber o que entrou.
      onFechar={() => { if (!trazer.isPending) aoFechar() }}
      titulo={unica ? `Trazer ${AREAS[unica].rotulo.toLowerCase()} de outra loja` : 'Trazer de outra loja'}
      className="max-w-lg"
      acoes={
        trazer.data ? (
          <Button className="w-full" onClick={aoFechar}>Fechar</Button>
        ) : (
          <>
            <Button
              className="w-full"
              loading={trazer.isPending}
              disabled={!origem || escolhidas.length === 0}
              onClick={() => { if (origem) trazer.mutate({ origemId: origem.id, destinoId: destino.id, areas: escolhidas }) }}
            >
              Trazer para {destino.nome}
            </Button>
            <Button variante="secondary" className="w-full" disabled={trazer.isPending} onClick={aoFechar}>Cancelar</Button>
          </>
        )
      }
    >
      {trazer.data ? (
        <div className="flex flex-col gap-2" aria-live="polite">
          <p>De {origem?.nome} para <strong className="text-tinta">{destino.nome}</strong>:</p>
          {trazer.data.map((r) => (
            <Banner key={r.area} tom={r.erro ? 'erro' : 'sucesso'}>
              <strong>{AREAS[r.area].rotulo}:</strong> {r.erro ?? textoResultado(r.area, r.resultado!)}
            </Banner>
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {origens.length > 1 ? (
            <Field label="Trazer de">
              <Select ariaLabel="Trazer de" value={origemId} onChange={setOrigemId} options={[{ value: '', label: 'Escolha a loja' }, ...origens.map((l) => ({ value: l.id, label: l.nome }))]} />
            </Field>
          ) : null}
          <dl className="grid gap-2 sm:grid-cols-2">
            {origens.length === 1 && <Dado rotulo="Trazer de">{origem?.nome}</Dado>}
            <Dado rotulo="Para">{destino.nome}</Dado>
          </dl>

          {unica ? (
            <p>{AREAS[unica].dica}</p>
          ) : (
            <Field label="O que trazer" grupo>
              <div className="flex flex-col gap-2">
                {areas.map((a) => (
                  <CaixaMarcar
                    key={a}
                    variante="cartao"
                    rotulo={AREAS[a].rotulo}
                    dica={AREAS[a].dica}
                    checked={marcadas.has(a)}
                    disabled={trazer.isPending}
                    onChange={(e) => alternar(a, e.target.checked)}
                  />
                ))}
              </div>
            </Field>
          )}

          <Banner tom="info">
            O que {destino.nome} já tem fica como está. Pedidos, vendas e valores a pagar continuam separados em cada
            loja. Apagar ou desativar em uma loja não apaga na outra.
          </Banner>
        </div>
      )}
    </Dialog>
  )
}
