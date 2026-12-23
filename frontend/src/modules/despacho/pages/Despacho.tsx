// /despacho: painel de despacho. Pedidos prontos para sair (atribuir motoboy ou montar corrida),
// corridas abertas (sequenciar, despachar, concluir) e a carga de cada motoboy. O painel se
// atualiza sozinho. Todas as regras (pedido em corrida, corrida imutavel etc.) sao da api.
import { useMemo, useState } from 'react'
import { diaSaoPaulo, formatarCentavos, precisaPerguntarForma } from '@/shared/format'
import { Bike, PackageCheck, Route } from 'lucide-react'
import { Link } from 'react-router'
import { ApiError } from '@/shared/api_client'
import { useTenant } from '@/shared/tenant'
import {
  Badge,
  Banner,
  Button,
  Card,
  EmptyState,
  ConfirmDialog,
  ErrorState,
  Select,
  Skeleton,
  useToast,
  FormaEntregaDialog,
  Pagina,
} from '@/shared/ui'
import type { FormaNaEntrega } from '@/shared/ui'
import {
  motoboysDasLojas, useAdicionarPedidos, useAjustarEntrega, useAtribuirMotoboy, useDefinirModo, useCriarCorrida, useDespachoPainel, useMarcarEntregue, useMarcarRetirado, useSairPedido,
} from '../api'
import type { PedidoPronto } from '../api'
import { AjustarEntregaDialog } from '../components/AjustarEntregaDialog'
import { ForaDaAreaDialog } from '../components/ForaDaAreaDialog'
import { CorridaCard } from '../components/CorridaCard'
import { PedidoNaRuaCard } from '../components/PedidoNaRuaCard'
import { PedidoProntoCard } from '../components/PedidoProntoCard'
import { ROTULO_VEICULO, estadoDaCorrida, avisoRetiradaEncomenda, exigeConfirmarForaDaArea, motivoSemAviso, textoSemAviso, type MotivoSemAviso } from '../estados'

function mensagem(e: unknown, padrao: string): string {
  return e instanceof ApiError ? e.message : padrao
}

export default function Despacho() {
  const painel = useDespachoPainel()
  const atribuir = useAtribuirMotoboy()
  const criar = useCriarCorrida()
  const adicionar = useAdicionarPedidos()
  const sair = useSairPedido()
  const retirado = useMarcarRetirado()
  const entregue = useMarcarEntregue()
  const ajustar = useAjustarEntrega()
  const definirModo = useDefinirModo()
  const [ajustando, setAjustando] = useState<PedidoPronto | null>(null)
  const [erroAjuste, setErroAjuste] = useState<string | null>(null)
  const { mostrarToast } = useToast()
  const tenant = useTenant()
  // Com mais de uma loja os códigos repetem: o título e os cartões dizem de qual loja é a tela.
  const lojaNome = tenant.lojas.length > 1 ? tenant.lojaAtiva?.nome : undefined
  // O título mostra a loja sempre (Pedidos já faz isso); os cartões só com mais de uma loja.
  const esteira = painel.data?.modo === 'esteira_unica' && (painel.data?.lojas.length ?? 0) > 1
  const lojaTitulo = esteira ? 'todas as lojas' : tenant.lojaAtiva?.nome
  // Retirar encomenda com saldo em aberto ou de data futura pede confirmação (marcos-r12-001).
  const [retirando, setRetirando] = useState<{ id: string; texto: string } | null>(null)
  const [foraDaArea, setForaDaArea] = useState<{ pedido: PedidoPronto; porAplicativo: boolean; motoboyId?: string } | null>(null)
  const [erroForaDaArea, setErroForaDaArea] = useState<string | null>(null)

  const [selecionados, setSelecionados] = useState<ReadonlySet<string>>(new Set())
  const [motoboyNova, setMotoboyNova] = useState('')
  const [corridaAlvo, setCorridaAlvo] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [semAviso, setSemAviso] = useState<MotivoSemAviso | null>(null)
  const [atribuindoId, setAtribuindoId] = useState<string | null>(null)

  const prontos = useMemo(() => painel.data?.pedidos_prontos ?? [], [painel.data])
  const retiradas = useMemo(() => painel.data?.retiradas_prontas ?? [], [painel.data])
  const naRua = useMemo(() => painel.data?.pedidos_na_rua ?? [], [painel.data])
  const [saindoId, setSaindoId] = useState<string | null>(null)
  const corridas = useMemo(() => painel.data?.corridas ?? [], [painel.data])
  const motoboys = useMemo(() => painel.data?.motoboys ?? [], [painel.data])
  const corridasMontando = corridas.filter((c) => estadoDaCorrida(c) === 'montando')

  // So conta o que ainda esta pronto (o painel atualiza sozinho e pedidos saem da lista).
  const idsSelecionados = prontos.filter((p) => selecionados.has(p.pedido_id)).map((p) => p.pedido_id)
  const alvoValido = corridasMontando.some((c) => c.id === corridaAlvo) ? corridaAlvo : (corridasMontando[0]?.id ?? '')

  function alternar(id: string) {
    setSelecionados((atual) => {
      const novo = new Set(atual)
      if (novo.has(id)) novo.delete(id)
      else novo.add(id)
      return novo
    })
  }

  function atribuirMotoboy(pedidoId: string, motoboyId: string) {
    setErro(null)
    setSemAviso(null) // o aviso é de um despacho só: outra ação o tira da tela
    setAtribuindoId(pedidoId)
    atribuir.mutate(
      { pedidoId, motoboyId },
      {
        onSuccess: () => mostrarToast('Motoboy atribuído ao pedido.', { tom: 'sucesso' }),
        onError: (e) => setErro(mensagem(e, 'Não foi possível atribuir o motoboy.')),
        onSettled: () => setAtribuindoId(null),
      },
    )
  }

  function sairPedido(pedidoId: string, retirada: boolean, confirmarForaDaArea = false, porAplicativo = false, forma?: FormaNaEntrega, motoboyId?: string) {
    setErro(null)
    setSemAviso(null) // o aviso é de um despacho só: outra ação o tira da tela
    setSaindoId(pedidoId)
    const opcoes = {
      onSuccess: (resposta: unknown) => {
        mostrarToast(retirada ? 'Retirada registrada.' : 'Pedido saiu para entrega.', { tom: 'sucesso' })
        const motivo = retirada ? null : motivoSemAviso(resposta)
        if (motivo) setSemAviso(motivo)
      },
      onError: (e: Error) => setErro(mensagem(e, 'Não foi possível concluir. Tente de novo.')),
      onSettled: () => {
        setSaindoId(null)
        setForaDaArea(null)
      },
    }
    if (retirada) retirado.mutate({ pedidoId, forma }, opcoes)
    else if (motoboyId) {
      // Um só motoboy livre: atribui e manda sair no mesmo toque. Se a atribuição falha, o pedido não sai.
      atribuir.mutateAsync({ pedidoId, motoboyId }).then(
        () => sair.mutate({ pedidoId, confirmarForaDaArea, porAplicativo }, opcoes),
        (e: Error) => { setErro(mensagem(e, 'Não foi possível atribuir o motoboy.')); setSaindoId(null); setForaDaArea(null) },
      )
    } else sair.mutate({ pedidoId, confirmarForaDaArea, porAplicativo }, opcoes)
  }

  // Entregue e retirada pedem a forma de pagamento num toque, marcada com a que o cliente informou.
  const [formaEntrega, setFormaEntrega] = useState<{ pedido: PedidoPronto; retirada: boolean } | null>(null)
  function pedirForma(pedido: PedidoPronto, retirada: boolean) {
    if (precisaPerguntarForma(pedido.situacao_pagamento)) setFormaEntrega({ pedido, retirada })
    else if (retirada) sairPedido(pedido.pedido_id, true)
    else marcarEntregue(pedido.pedido_id)
  }

  function marcarEntregue(pedidoId: string, forma?: FormaNaEntrega) {
    setErro(null)
    setSemAviso(null) // o aviso é de um despacho só: outra ação o tira da tela
    setSaindoId(pedidoId)
    entregue.mutate(
      { pedidoId, forma },
      {
        onSuccess: () => mostrarToast('Pedido entregue.', { tom: 'sucesso' }),
        onError: (e) => setErro(mensagem(e, 'Não foi possível marcar como entregue. Tente de novo.')),
        onSettled: () => setSaindoId(null),
      },
    )
  }

  /** Entrega fora da área e sem taxa pede confirmação antes de sair; as demais saem direto. */
  function pedirSaida(pedido: (typeof prontos)[number], porAplicativo = false, motoboyId?: string) {
    if (exigeConfirmarForaDaArea(pedido)) { setErroForaDaArea(null); setForaDaArea({ pedido, porAplicativo, motoboyId }) }
    else sairPedido(pedido.pedido_id, false, false, porAplicativo, undefined, motoboyId)
  }

  function pedirRetirada(pedido: PedidoPronto) {
    const dia = pedido.agendado_para ? diaSaoPaulo(pedido.agendado_para) : null
    const texto = avisoRetiradaEncomenda(pedido, diaSaoPaulo(new Date().toISOString()), dia, formatarCentavos)
    if (texto) setRetirando({ id: pedido.pedido_id, texto })
    else pedirForma(pedido, true)
  }

  function novaCorrida() {
    setErro(null)
    setSemAviso(null) // o aviso é de um despacho só: outra ação o tira da tela
    criar.mutate(
      { motoboyId: motoboyNova || undefined, pedidoIds: idsSelecionados },
      {
        onSuccess: () => {
          setSelecionados(new Set())
          setMotoboyNova('')
          mostrarToast('Corrida criada. Confira a ordem das paradas e despache.', { tom: 'sucesso' })
        },
        onError: (e) => setErro(mensagem(e, 'Não foi possível criar a corrida.')),
      },
    )
  }

  function adicionarAFila() {
    if (!alvoValido) return
    setErro(null)
    setSemAviso(null) // o aviso é de um despacho só: outra ação o tira da tela
    adicionar.mutate(
      { corridaId: alvoValido, pedidoIds: idsSelecionados },
      {
        onSuccess: () => {
          setSelecionados(new Set())
          mostrarToast('Pedidos adicionados à corrida.', { tom: 'sucesso' })
        },
        onError: (e) => setErro(mensagem(e, 'Não foi possível adicionar à corrida.')),
      },
    )
  }

  return (
    <Pagina
      titulo={lojaTitulo ? `Entregas · ${lojaTitulo}` : 'Entregas'}
      descricao={
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="inline-flex items-center gap-1.5 rounded-pill bg-folha/10 px-2 py-0.5 text-xs font-bold text-folha">
            <span className="relative flex size-1.5" aria-hidden>
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-folha opacity-60" />
              <span className="relative inline-flex size-1.5 rounded-full bg-folha" />
            </span>
            Ao vivo
          </span>
          <span>Pedidos prontos, pedidos na rua e corridas. Atualiza sozinho.</span>
        </span>
      }
      acoes={
        tenant.lojas.length > 1 && painel.data && (
          <Select
            className="min-w-56"
            ariaLabel="Modo do despacho"
            value={painel.data.modo}
            onChange={(modo) =>
              definirModo.mutate(
                { modo: modo as 'por_loja' | 'esteira_unica' },
                { onError: (e) => setErro(mensagem(e, 'Não foi possível mudar o modo do despacho.')) },
              )}
            options={[
              { value: 'por_loja', label: 'Uma fila por loja' },
              { value: 'esteira_unica', label: 'Esteira única (todas as lojas)' },
            ]}
          />
        )
      }
      classNameCabecalho="mb-0"
    >
           {painel.isPending && (
             <div aria-busy="true" aria-label="Carregando despacho" className="flex flex-col gap-3">
               <Skeleton className="h-20 w-full" />
               <Skeleton className="h-32 w-full" />
               <Skeleton className="h-32 w-full" />
             </div>
           )}
           {painel.isError && <ErrorState aoTentarDeNovo={() => void painel.refetch()} />}

           {painel.isSuccess && (
             <div className="flex flex-col gap-8">
               <dl
                 className="flex items-stretch divide-x divide-linha overflow-hidden rounded-card border border-linha bg-cartao"
                 aria-label="Situação do despacho agora"
               >
                 <Contador icone={<PackageCheck className="size-4" aria-hidden />} rotulo="Prontos" valor={prontos.length} />
                 <Contador icone={<Bike className="size-4" aria-hidden />} rotulo="Na rua" valor={naRua.length} />
                 <Contador icone={<Route className="size-4" aria-hidden />} rotulo="Corridas" valor={corridas.length} />
                 <Contador icone={<Bike className="size-4" aria-hidden />} rotulo="Motoboys" valor={motoboys.length} />
               </dl>

               {erro && <Banner tom="erro">{erro}</Banner>}
               {semAviso && (
                 <Banner tom="atencao">
                   <div className="flex flex-wrap items-center justify-between gap-2">
                     <span>
                       {textoSemAviso(semAviso)}{' '}
                       <Link to="/motoboys" className="font-medium underline underline-offset-2">
                         Abrir Motoboys
                       </Link>
                     </span>
                     <button type="button" className="text-sm font-medium underline underline-offset-2" onClick={() => setSemAviso(null)}>
                       Entendi
                     </button>
                   </div>
                 </Banner>
               )}

               <section aria-labelledby="titulo-prontos" className="flex flex-col gap-3">
                 <h2 id="titulo-prontos" className="flex items-baseline gap-2 text-xl text-salvia">
                   Prontos para sair
                   {prontos.length > 0 && <span className="text-sm font-normal tabular-nums text-tinta-2">{prontos.length}</span>}
                 </h2>

                 {idsSelecionados.length > 0 && (
                   <Card className="flex flex-col gap-3 border-salvia bg-salvia-claro p-4">
                     <p className="text-sm font-medium text-tinta">
                       {idsSelecionados.length} {idsSelecionados.length === 1 ? 'pedido selecionado' : 'pedidos selecionados'}.
                       A ordem das paradas segue a ordem da lista; ajuste na corrida depois.
                     </p>
                     <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                       <div className="flex flex-1 flex-wrap items-center gap-2">
                         <Select
                           className="min-w-0 flex-1 basis-44"
                           ariaLabel="Motoboy da nova corrida"
                           value={motoboyNova}
                           onChange={setMotoboyNova}
                           options={[
                             { value: '', label: 'Motoboy ' },
                             ...motoboysDasLojas(motoboys, [...new Set(prontos.filter((p) => selecionados.has(p.pedido_id)).map((p) => p.loja_id))]).map((m) => ({ value: m.id, label: m.nome })),
                           ]}
                         />
                         <Button loading={criar.isPending} onClick={novaCorrida}>
                           Nova corrida
                         </Button>
                       </div>
                       {corridasMontando.length > 0 && (
                         <div className="flex flex-1 flex-wrap items-center gap-2">
                           <Select
                             className="min-w-0 flex-1 basis-44"
                             ariaLabel="Corrida para adicionar os pedidos"
                             value={alvoValido}
                             onChange={setCorridaAlvo}
                             options={corridasMontando.map((c, i) => ({
                               value: c.id,
                               label: `Corrida ${i + 1}${c.motoboy_nome ? ` (${c.motoboy_nome})` : ''}`,
                             }))}
                           />
                           <Button variante="secondary" loading={adicionar.isPending} onClick={adicionarAFila}>
                             Adicionar à corrida
                           </Button>
                         </div>
                       )}
                       <Button variante="ghost" onClick={() => setSelecionados(new Set())}>
                         Limpar seleção
                       </Button>
                     </div>
                   </Card>
                 )}

                 {prontos.length === 0 ? (
                   <EmptyState
                     icone={<PackageCheck className="size-7" aria-hidden />}
                     titulo="Nenhum pedido pronto para sair"
                     descricao="Pedidos de entrega aparecem aqui quando a cozinha marca como pronto. Para sair, precisam de motoboy ou de entrega por aplicativo."
                   />
                 ) : (
                   <ul className="grid grid-cols-1 gap-3 xl:grid-cols-2">
                     {prontos.map((p) => (
                       <li key={p.pedido_id}>
                         <PedidoProntoCard
                           pedido={p}
                           motoboys={motoboys}
                           selecionado={selecionados.has(p.pedido_id)}
                           aoAlternar={() => alternar(p.pedido_id)}
                           aoAtribuir={(motoboyId) => atribuirMotoboy(p.pedido_id, motoboyId)}
                           atribuindo={atribuindoId === p.pedido_id}
                           aoSair={(motoboyId) => pedirSaida(p, false, motoboyId)}
                           aoSairPorAplicativo={() => pedirSaida(p, true)}
                           lojaNome={esteira ? p.loja_nome : lojaNome}
                           aoAjustarEntrega={() => { setErroAjuste(null); setAjustando(p) }}
                           saindo={saindoId === p.pedido_id}
                         />
                       </li>
                     ))}
                   </ul>
                 )}
               </section>

               {retiradas.length > 0 && (
                 <section aria-labelledby="titulo-retiradas" className="flex flex-col gap-3">
                   <h2 id="titulo-retiradas" className="flex items-baseline gap-2 text-xl text-salvia">
                     Retiradas prontas
                     <span className="text-sm font-normal tabular-nums text-tinta-2">{retiradas.length}</span>
                   </h2>
                   <ul className="grid grid-cols-1 gap-3 xl:grid-cols-2">
                     {retiradas.map((p) => (
                       <li key={p.pedido_id}>
                         <PedidoProntoCard
                           pedido={p}
                           motoboys={motoboys}
                           retirada
                           lojaNome={esteira ? p.loja_nome : lojaNome}
                           selecionado={false}
                           aoAlternar={() => undefined}
                           aoAtribuir={() => undefined}
                           atribuindo={false}
                           aoSair={() => pedirRetirada(p)}
                           saindo={saindoId === p.pedido_id}
                         />
                       </li>
                     ))}
                   </ul>
                 </section>
               )}

      <section aria-labelledby="titulo-na-rua" className="flex flex-col gap-3">
                 <h2 id="titulo-na-rua" className="flex items-baseline gap-2 text-xl text-salvia">
                   Na rua
                   {naRua.length > 0 && <span className="text-sm font-normal tabular-nums text-tinta-2">{naRua.length}</span>}
                 </h2>
                 {naRua.length === 0 ? (
                   <EmptyState
                     icone={<Bike className="size-7" aria-hidden />}
                     titulo="Nenhum pedido na rua"
                     descricao="Os pedidos que saíram sem corrida aparecem aqui, com o entregador, o pagamento e o troco."
                   />
                 ) : (
                   <ul className="grid grid-cols-1 gap-3 xl:grid-cols-2">
                     {naRua.map((p) => (
                       <li key={p.pedido_id}>
                         <PedidoNaRuaCard pedido={p} lojaNome={esteira ? p.loja_nome : lojaNome} aoEntregue={() => pedirForma(p, false)} entregando={saindoId === p.pedido_id} />
                       </li>
                     ))}
                   </ul>
                 )}
               </section>

               <section aria-labelledby="titulo-corridas" className="flex flex-col gap-3">
                 <h2 id="titulo-corridas" className="flex items-baseline gap-2 text-xl text-salvia">
                   Corridas
                   {corridas.length > 0 && <span className="text-sm font-normal tabular-nums text-tinta-2">{corridas.length}</span>}
                 </h2>
                 {corridas.length === 0 ? (
                   <EmptyState
                     icone={<Route className="size-7" aria-hidden />}
                     titulo="Nenhuma corrida aberta"
                     descricao="Selecione pedidos prontos e monte uma corrida para um motoboy."
                   />
                 ) : (
                   <ul className="grid grid-cols-1 gap-3 xl:grid-cols-2">
                     {corridas.map((c) => (
                       <li key={c.id}>
                         <CorridaCard corrida={c} motoboys={motoboys} lojaNome={lojaNome} lojaPorParada={esteira} aoSemAviso={setSemAviso} />
                       </li>
                     ))}
                   </ul>
                 )}
               </section>

               <section aria-labelledby="titulo-motoboys" className="flex flex-col gap-3">
                 <h2 id="titulo-motoboys" className="flex items-baseline gap-2 text-xl text-salvia">
                   Motoboys
                   {motoboys.length > 0 && <span className="text-sm font-normal tabular-nums text-tinta-2">{motoboys.length}</span>}
                 </h2>
                 {motoboys.length === 0 ? (
                   <EmptyState
                     icone={<Bike className="size-7" aria-hidden />}
                     titulo="Nenhum motoboy ativo"
                     descricao="Cadastre um motoboy para atribuir entregas."
                     acao={
                       <Link to="/motoboys" className="font-medium text-salvia underline underline-offset-2">
                         Cadastrar motoboy
                       </Link>
                     }
                   />
                 ) : (
                   <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                     {motoboys.map((m) => {
                       const ocupadoFora = m.corridas_abertas_outras_lojas > 0 || m.pedidos_em_aberto_outras_lojas > 0
                       const livre = m.corridas_abertas === 0 && m.pedidos_em_aberto === 0 && !ocupadoFora
                       return (
                         <li key={m.id}>
                           <Card className="flex items-center gap-3 p-4">
                             <span
                               aria-hidden
                               className="flex size-10 flex-none items-center justify-center rounded-full bg-papel-2 text-sm font-bold text-tinta-2"
                             >
                               {inicialMotoboy(m.nome)}
                             </span>
                             <span className="flex min-w-0 flex-1 flex-col">
                               <span className="truncate text-sm font-medium text-tinta">{m.nome}</span>
                               <span className="text-xs text-tinta-2">{ROTULO_VEICULO[m.veiculo]}</span>
                               {ocupadoFora && (
                                 <span className="text-xs text-ambar-texto">
                                   Ocupado em outra loja{m.ocupado_em_lojas.length > 0 ? `: ${m.ocupado_em_lojas.join(', ')}` : ''}
                                 </span>
                               )}
                             </span>
                             {livre ? (
                               <Badge tom="sucesso">Livre</Badge>
                             ) : (
                               <span className="flex-none text-right text-xs text-tinta-2">
                                 <span className="tabular block text-tinta">
                                   {m.corridas_abertas} {m.corridas_abertas === 1 ? 'corrida' : 'corridas'}
                                 </span>
                                 <span className="tabular block">
                                   {m.pedidos_em_aberto} {m.pedidos_em_aberto === 1 ? 'pedido' : 'pedidos'}
                                 </span>
                               </span>
                             )}
                           </Card>
                         </li>
                       )
                     })}
                   </ul>
                 )}
               </section>
             </div>
           )}

           <AjustarEntregaDialog
             pedido={ajustando}
             salvando={ajustar.isPending}
             erro={erroAjuste}
             aoFechar={() => setAjustando(null)}
             aoSalvar={(taxaCentavos, valorMotoboyCentavos) =>
               ajustando &&
               ajustar.mutate(
                 { pedidoId: ajustando.pedido_id, taxaCentavos, valorMotoboyCentavos },
                 {
                   onSuccess: () => { setAjustando(null); mostrarToast('Taxa e valor do motoboy salvos.') },
                   onError: (e) => setErroAjuste(mensagem(e, 'Não foi possível salvar. Tente de novo.')),
                 },
               )}
           />

           <FormaEntregaDialog
             aberto={formaEntrega !== null}
             codigo={formaEntrega?.pedido.codigo ?? null}
             formaInformada={formaEntrega?.pedido.forma_pagamento ?? null}
             carregando={saindoId !== null}
             onEscolher={(forma) => {
               const f = formaEntrega
               setFormaEntrega(null)
               if (!f) return
               if (f.retirada) sairPedido(f.pedido.pedido_id, true, false, false, forma)
               else marcarEntregue(f.pedido.pedido_id, forma)
             }}
             onCancelar={() => setFormaEntrega(null)}
           />

           <ConfirmDialog
             aberto={retirando !== null}
             titulo="Concluir a encomenda"
             textoConfirmar="Concluir"
             textoCancelar="Voltar"
             carregando={saindoId !== null}
             onConfirmar={() => {
               const r = retirando
               setRetirando(null)
               const alvo = r ? retiradas.find((x) => x.pedido_id === r.id) : undefined
               if (alvo) pedirForma(alvo, true)
             }}
             onCancelar={() => setRetirando(null)}
           >
             {retirando?.texto}
           </ConfirmDialog>

           <ForaDaAreaDialog
             pedido={foraDaArea?.pedido ?? null}
             porAplicativo={foraDaArea?.porAplicativo ?? false}
             salvando={ajustar.isPending || saindoId !== null}
             erro={erroForaDaArea}
             aoFechar={() => setForaDaArea(null)}
             aoConfirmar={(taxaCentavos, valorMotoboyCentavos) => {
               const alvo = foraDaArea
               if (!alvo) return
               // Grava a taxa e o valor do motoboy no pedido e só depois sai: o acerto nunca fica com R$ 0,00.
               ajustar.mutate(
                 { pedidoId: alvo.pedido.pedido_id, taxaCentavos, valorMotoboyCentavos },
                 {
                   onSuccess: () => sairPedido(alvo.pedido.pedido_id, false, true, alvo.porAplicativo, undefined, alvo.motoboyId),
                   onError: (e) => setErroForaDaArea(mensagem(e, 'Não foi possível salvar os valores. Tente de novo.')),
                 },
               )
             }}
           />
    </Pagina>
  )
}

/** Primeira letra do nome do motoboy (avatar decorativo); `?` quando vazio. */
function inicialMotoboy(nome: string): string {
  const letra = nome.trim().charAt(0)
  return letra ? letra.toUpperCase() : '?'
}

function Contador({ icone, rotulo, valor }: { icone: React.ReactNode; rotulo: string; valor: number }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1.5 px-2 py-3 sm:px-5">
      <dt className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-[0.02em] text-tinta-2 sm:gap-1.5 sm:tracking-[0.06em]">
        <span className="hidden text-salvia min-[400px]:inline">{icone}</span>
        {rotulo}
      </dt>
      <dd className="font-display text-[26px] font-semibold leading-none tabular-nums text-tinta">{valor}</dd>
    </div>
  )
}
