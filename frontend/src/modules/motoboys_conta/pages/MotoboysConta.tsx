// /motoboys: o motoboy da conta atende várias lojas com um cadastro só. Marque as lojas em que a
// pessoa roda, una cadastros duplicados ou separe uma loja. O histórico e o acerto seguem por loja.
import { useState } from 'react'
import { Bike, Plus } from 'lucide-react'
import { ApiError } from '@/shared/api_client'
import { TrazerDeLoja } from '@/shared/trazer_de_loja'
import { Badge, Banner, Button, Card, EmptyState, ErrorState, Select, Skeleton, useToast, Pagina } from '@/shared/ui'
import { AcertoDevido } from '../components/AcertoDevido'
import { MotoboyDialog } from '../components/MotoboyDialog'
import { useAtenderEm, useDesativar, useMotoboysConta, useReativar, useSeparar, useUnir, type MotoboyContaSaida } from '../api'
import { rotuloQuantasLojas } from '../rotulos'

const NENHUM = ''
const NOME_VEICULO: Record<string, string> = { moto: 'moto', bicicleta: 'bicicleta', carro: 'carro', a_pe: 'a pé' }

function mensagem(e: unknown): string {
  return e instanceof ApiError ? e.message : 'Não foi possível salvar.'
}

export default function MotoboysConta() {
  const lista = useMotoboysConta()
  const atender = useAtenderEm()
  const unir = useUnir()
  const separar = useSeparar()
  const desativar = useDesativar()
  const reativar = useReativar()
  const { mostrarToast } = useToast()
  const [erro, setErro] = useState<string | null>(null)
  // Diálogo de cadastro (editar = null) ou de edição de uma linha do motoboy numa loja.
  const [dialogo, setDialogo] = useState<{ editar: { pessoaId: string; lojaId: string; lojaNome: string } | null } | null>(null)
  const lojasGerenciaveis = (lista.data?.lojas ?? []).filter((l) => l.pode_gerir)

  const ocupado = atender.isPending || unir.isPending || separar.isPending || desativar.isPending || reativar.isPending
  const falha = (e: Error) => setErro(mensagem(e))
  const ok = (texto: string) => () => {
    setErro(null)
    mostrarToast(texto, { tom: 'sucesso' })
  }

  return (
    <Pagina
      titulo="Motoboys da conta"
      descricao="Cadastre os motoboys e veja quanto pagar a cada um. Quem entrega em mais de uma loja tem um cadastro só, mas as entregas, a diária e o valor a pagar são de cada loja."
      acoes={
        lojasGerenciaveis.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            <TrazerDeLoja areas={['motoboys']} />
            <Button variante="primary" onClick={() => setDialogo({ editar: null })}>
              <Plus strokeWidth={1.75} className="size-4" aria-hidden />
              Novo motoboy
            </Button>
          </div>
        ) : undefined
      }
      className="animate-rise"
    >
      <AcertoDevido />
      {erro && <div className="mb-4"><Banner tom="atencao">{erro}</Banner></div>}

      {lista.isPending && <Skeleton className="h-28 w-full" />}
      {lista.isError && <ErrorState aoTentarDeNovo={() => void lista.refetch()} />}
      {lista.isSuccess && lista.data.itens.length === 0 && (
        <EmptyState
          icone={<Bike className="size-7" aria-hidden />}
          titulo="Nenhum motoboy ainda"
          descricao="Cadastre o primeiro motoboy para atribuir entregas na tela Entregas."
          acao={
            lojasGerenciaveis.length > 0 ? (
              <Button variante="primary" onClick={() => setDialogo({ editar: null })}>
                <Plus strokeWidth={1.75} className="size-4" aria-hidden />
                Novo motoboy
              </Button>
            ) : undefined
          }
        />
      )}
      {lista.isSuccess && (
        <ul className="flex flex-col gap-3">
          {lista.data.itens.map((m) => (
            <li key={m.id}>
              <CartaoMotoboy
                m={m}
                todos={lista.data.itens}
                lojasDaConta={lista.data.lojas}
                ocupado={ocupado}
                aoEditar={(l) => l.pessoa_id && setDialogo({ editar: { pessoaId: l.pessoa_id, lojaId: l.loja_id, lojaNome: l.loja_nome } })}
                aoAtender={(lojaId) => atender.mutate({ id: m.id, loja_destino_id: lojaId }, { onSuccess: ok('Loja marcada.'), onError: falha })}
                aoSeparar={(lojaId) => separar.mutate({ id: m.id, lojaId }, { onSuccess: ok('Loja separada.'), onError: falha })}
                aoMudarAtivo={(lojaId, ativo) => {
                  if (!ativo) {
                    // Reversível: desativa na hora e oferece Desfazer (Reativar), sem confirmação.
                    return desativar.mutate(
                      { id: m.id, lojaId },
                      {
                        onSuccess: () => {
                          setErro(null)
                          // Desativar vale numa loja só: o aviso diz qual, para ninguém achar que saiu das duas.
                          const loja = m.lojas.find((l) => l.loja_id === lojaId)?.loja_nome
                          mostrarToast(m.lojas.length > 1 && loja ? `${m.nome} desativado só em ${loja}.` : `${m.nome} desativado.`, {
                            tom: 'sucesso',
                            acao: {
                              rotulo: 'Desfazer',
                              aoClicar: () => reativar.mutate({ id: m.id, lojaId }, { onSuccess: ok('Motoboy reativado.'), onError: falha }),
                            },
                          })
                        },
                        onError: falha,
                      },
                    )
                  }
                  reativar.mutate({ id: m.id, lojaId }, { onSuccess: ok('Motoboy reativado.'), onError: falha })
                }}
                aoUnir={(outroId) => unir.mutate({ id: m.id, outro_id: outroId }, { onSuccess: ok('Cadastros unidos.'), onError: falha })}
              />
            </li>
          ))}
        </ul>
      )}

      <MotoboyDialog
        aberto={dialogo != null}
        aoFechar={() => setDialogo(null)}
        lojas={lojasGerenciaveis}
        editar={dialogo?.editar ?? null}
      />
    </Pagina>
  )
}

interface CartaoProps {
  m: MotoboyContaSaida
  todos: ReadonlyArray<MotoboyContaSaida>
  lojasDaConta: ReadonlyArray<{ id: string; nome: string; pode_gerir: boolean }>
  ocupado: boolean
  aoEditar: (l: MotoboyContaSaida['lojas'][number]) => void
  aoAtender: (lojaId: string) => void
  aoSeparar: (lojaId: string) => void
  aoMudarAtivo: (lojaId: string, ativo: boolean) => void
  aoUnir: (outroId: string) => void
}

function CartaoMotoboy({ m, todos, lojasDaConta, ocupado, aoEditar, aoAtender, aoSeparar, aoMudarAtivo, aoUnir }: CartaoProps) {
  const [outro, setOutro] = useState(NENHUM)
  const idsAtendidas = new Set(m.lojas.map((l) => l.loja_id))
  const faltam = lojasDaConta.filter((l) => !idsAtendidas.has(l.id) && l.pode_gerir)
  const duplicados = todos.filter((x) => x.id !== m.id)
  // Nomes repetidos ficam iguais no seletor: acrescenta as lojas e o veículo, e o número se ainda empatar.
  const rotulo = (x: MotoboyContaSaida): string => {
    const lojas = x.lojas.filter((l) => l.ativo).map((l) => l.loja_nome).join(', ') || 'sem loja ativa'
    const base = `${x.nome} (${lojas}, ${NOME_VEICULO[x.veiculo] ?? x.veiculo})`
    const iguais = duplicados.filter((d) => d.nome === x.nome && d.veiculo === x.veiculo && d.lojas.map((l) => l.loja_nome).join() === x.lojas.map((l) => l.loja_nome).join())
    return iguais.length > 1 ? `${base} n.º ${iguais.indexOf(x) + 1}` : base
  }

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <span className="text-base font-medium text-tinta">{m.nome}</span>
        <span className="text-xs text-tinta-2">{rotuloQuantasLojas(m.lojas)}</span>
      </div>

      <ul className="flex flex-col gap-1 text-sm">
        {m.lojas.map((l) => (
          <li key={l.motoboy_id} className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="min-w-0 flex-1 basis-48 break-words text-tinta">{l.loja_nome}</span>
            {!l.ativo && <Badge tom="neutro">Inativo</Badge>}
            <span className="ml-auto flex flex-wrap items-center gap-1">
              {l.pode_gerir && l.pessoa_id && (
                <Button variante="ghost" disabled={ocupado} onClick={() => aoEditar(l)}>
                  Editar
                </Button>
              )}
              {l.pode_gerir && (
                <Button variante="ghost" disabled={ocupado} onClick={() => aoMudarAtivo(l.loja_id, !l.ativo)}>
                  {l.ativo ? 'Desativar' : 'Reativar'}
                </Button>
              )}
              {l.pode_gerir && m.lojas.length > 1 && (
                <Button variante="ghost" disabled={ocupado} onClick={() => aoSeparar(l.loja_id)}>
                  Separar
                </Button>
              )}
            </span>
          </li>
        ))}
      </ul>

      {faltam.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {faltam.map((l) => (
            <Button key={l.id} variante="secondary" disabled={ocupado} onClick={() => aoAtender(l.id)}>
              Atende também em {l.nome}
            </Button>
          ))}
        </div>
      )}

      {duplicados.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <Select
            ariaLabel={`Unir outro cadastro a ${m.nome}`}
            value={outro}
            onChange={setOutro}
            className="w-full sm:w-64"
            options={[
              { value: NENHUM, label: 'Unir com outro cadastro...' },
              ...duplicados.map((x) => ({ value: x.id, label: rotulo(x) })),
            ]}
          />
          <Button variante="secondary" disabled={ocupado || outro === NENHUM} onClick={() => aoUnir(outro)}>
            Unir
          </Button>
        </div>
      )}
    </Card>
  )
}
