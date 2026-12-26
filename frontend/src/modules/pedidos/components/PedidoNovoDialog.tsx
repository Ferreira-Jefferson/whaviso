import { useEffect, useMemo, useState } from 'react'
import { ApiError } from '@/shared/api_client'
import { formatarCentavos, OPCOES_FORMA_PAGAMENTO, ROTULO_FORMA_PAGAMENTO, rotuloCliente, telefoneDoCliente, type FormaPagamentoChave } from '@/shared/format'
import {
  AlertaClienteSuspeito, Banner, Button, CaixaMarcar, CartaoClicavel, DateInput, Dialog, Field, Input, MoneyInput,
  PhoneInput, SegmentedControl, Select, SeloSuspeito, Skeleton, Textarea, useToast,
} from '@/shared/ui'
import type { ItemResolvido } from '@/shared/contracts/_generated/cardapio'
import type { PedidoCriarManualEntrada } from '@/shared/contracts/_generated/pedidos'
import { useCriarPedido } from '../api'
import {
  pareceTelefone,
  telefoneCompleto,
  useBuscarClientes,
  useCardapioPedivel,
  useCriarEndereco,
  useCriarOuAcharCliente,
  useClienteDetalhe,
  useEnderecosDoCliente,
  useLojaTemZonaDeEntrega,
  useRegrasEncomenda,
  useTaxaDaEntrega,
  type LocalDaEntrega,
} from '../api_manual'
import type { ItemDaBusca } from '../busca_itens'
import { faltando, precoUnitario, tituloDaLinha, type Linha } from '../itens_pedido'
import { ItensDoPedido } from './ItensDoPedido'

interface Props {
  aberto: boolean
  aoFechar: () => void
  /** Chamado ao enviar o lançamento: a página não avisa "chegou pedido novo" do que a própria dona lançou. */
  aoLancar?: () => void
}

type Forma = FormaPagamentoChave | 'fiado'
const OPCOES_MODALIDADE = [
  { value: 'entrega', label: 'Entrega' },
  { value: 'retirada', label: 'Retirada' },
] as const

const CHAVE_MODALIDADE = 'whaviso:pedido-manual:modalidade'

/** Última escolha da dona (neste aparelho). Storage bloqueado não pode quebrar o formulário. */
/** Valor que só muda depois de `ms` sem mudança: evita uma consulta por tecla. */
function useAtrasado<T>(valor: T, ms: number): T {
  const [atual, setAtual] = useState(valor)
  useEffect(() => {
    const t = setTimeout(() => setAtual(valor), ms)
    return () => clearTimeout(t)
  }, [valor, ms])
  return atual
}

function lerModalidadeLembrada(): 'entrega' | 'retirada' | null {
  try {
    const v = localStorage.getItem(CHAVE_MODALIDADE)
    return v === 'entrega' || v === 'retirada' ? v : null
  } catch {
    return null
  }
}
function lembrarModalidade(m: 'entrega' | 'retirada'): void {
  try {
    localStorage.setItem(CHAVE_MODALIDADE, m)
  } catch {
    /* sem storage: só não lembra */
  }
}

const OPCOES_FORMA_SINAL = OPCOES_FORMA_PAGAMENTO

/** Fiado vem logo depois de Pix: o cliente antigo que paga no fim do mês. */
const OPCOES_PAGAMENTO: ReadonlyArray<{ value: Forma; label: string }> = [
  ...OPCOES_FORMA_PAGAMENTO.filter((o) => o.value !== 'outro'),
  { value: 'fiado', label: 'Fiado (paga depois)' },
  { value: 'outro', label: ROTULO_FORMA_PAGAMENTO.outro },
]

/** Sao Paulo nao tem horario de verao desde 2019: o offset fixo -03:00 vale para a data de negocio. */
const paraIsoSaoPaulo = (dia: string, hora: string): string => `${dia}T${hora}:00-03:00`

/** Lancamento manual (telefone/balcao): cliente, itens com opcoes, entrega ou retirada, pagamento e encomenda. */
export function PedidoNovoDialog({ aberto, aoFechar, aoLancar }: Props) {
  // A busca e o pedido ficam lado a lado: a janela alarga depois de escolher o cliente.
  const [montando, setMontando] = useState(false)
  const fechar = () => {
    setMontando(false)
    aoFechar()
  }
  // O estado vive no corpo: ele e desmontado ao fechar, entao cada abertura comeca limpa.
  return (
    <Dialog aberto={aberto} onFechar={fechar} titulo="Novo pedido" className={montando ? 'max-w-5xl' : 'max-w-xl'}>
      {aberto && <Formulario aoFechar={fechar} aoLancar={aoLancar} aoMontar={setMontando} />}
    </Dialog>
  )
}

interface FormularioProps {
  aoFechar: () => void
  aoLancar: (() => void) | undefined
  /** true quando já há cliente e a pessoa monta o pedido. */
  aoMontar: (montando: boolean) => void
}

function Formulario({ aoFechar, aoLancar, aoMontar }: FormularioProps) {
  const { mostrarToast } = useToast()
  const [clienteId, setClienteId] = useState<string | null>(null)
  const [clienteNome, setClienteNome] = useState('')
  const [suspeito, setSuspeito] = useState<Suspeita | null>(null)

  if (clienteId === null) {
    return (
      <EtapaCliente
        aoEscolher={(id, nome, marca) => {
          setClienteId(id)
          setClienteNome(nome)
          setSuspeito(marca ?? null)
          aoMontar(true)
        }}
        aoFechar={aoFechar}
      />
    )
  }
  return (
    <EtapaPedido
      clienteId={clienteId}
      clienteNome={clienteNome}
      suspeito={suspeito}
      aoTrocarCliente={() => {
        setClienteId(null)
        aoMontar(false)
      }}
      aoLancar={aoLancar}
      aoCriado={(codigo) => {
        mostrarToast(`Pedido ${codigo} lançado.`)
        aoFechar()
      }}
      aoFechar={aoFechar}
    />
  )
}

/** Cliente marcado como suspeito pela loja (motivo opcional). */
interface Suspeita {
  motivo: string | null
}

function EtapaCliente({ aoEscolher, aoFechar }: { aoEscolher: (id: string, nome: string, suspeita?: Suspeita) => void; aoFechar: () => void }) {
  const [busca, setBusca] = useState('')
  const [telefone, setTelefone] = useState<string | null>(null)
  const [nome, setNome] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const achados = useBuscarClientes(busca)
  const criar = useCriarOuAcharCliente()

  function cadastrar() {
    setErro(null)
    if (!telefone) return setErro('Informe o telefone completo do cliente.')
    if (!nome.trim()) return setErro('Informe o nome do cliente.')
    criar.mutate(
      { telefone, nome: nome.trim() },
      {
        onSuccess: (c) => aoEscolher(c.id, nome.trim(), c.suspeito ? { motivo: c.suspeito_motivo ?? null } : undefined),
        onError: (e) => setErro(e instanceof ApiError ? e.message : 'Não foi possível cadastrar o cliente.'),
      },
    )
  }

  return (
    <div data-guia="pedidos.novo-cliente" className="grid gap-5">
      <section className="grid gap-2">
        <h3 className="text-sm font-bold text-tinta">1. Quem está pedindo?</h3>
        <Field label="Buscar cliente por nome ou telefone">
          <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Ex.: Maria ou 11 99999" />
        </Field>
        {busca.trim().length >= 2 && pareceTelefone(busca) && !telefoneCompleto(busca) && (
          <p className="text-sm text-tinta-2">Para buscar por telefone, digite o número completo com DDD.</p>
        )}
        {achados.isLoading && (
          <div aria-busy="true" aria-label="Buscando cliente">
            <Skeleton className="h-11" />
          </div>
        )}
        {achados.isError && <Banner tom="erro">Não foi possível buscar o cliente. Tente de novo.</Banner>}
        {achados.data && achados.data.itens.length === 0 && busca.trim().length >= 2 && (
          <p className="text-sm text-tinta-2">Nenhum cliente encontrado. Cadastre abaixo.</p>
        )}
        <ul className="grid gap-1.5">
          {achados.data?.itens.map((c) => (
            <li key={c.id}>
              <CartaoClicavel
                denso
                className="justify-between"
                onClick={() => aoEscolher(c.id, rotuloCliente(c.nome), c.suspeito ? { motivo: c.suspeito_motivo ?? null } : undefined)}
              >
                <b>{rotuloCliente(c.nome)}</b>
                {c.suspeito && <SeloSuspeito />}
                <span className="ml-auto text-tinta-2">{telefoneDoCliente(c, '')}</span>
              </CartaoClicavel>
            </li>
          ))}
        </ul>
      </section>

      <section className="grid gap-2 border-t border-linha pt-4">
        <h3 className="text-sm font-bold text-tinta">Cliente novo</h3>
        <Field label="Nome">
          <Input value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="off" />
        </Field>
        <Field label="Telefone (WhatsApp)">
          <PhoneInput value={telefone} onChange={setTelefone} />
        </Field>
        {erro && <Banner tom="erro">{erro}</Banner>}
        <div className="flex gap-2">
          <Button variante="secondary" onClick={aoFechar}>
            Cancelar
          </Button>
          <Button className="flex-1" loading={criar.isPending} onClick={cadastrar}>
            Cadastrar e continuar
          </Button>
        </div>
      </section>
    </div>
  )
}

interface EtapaProps {
  clienteId: string
  clienteNome: string
  suspeito: Suspeita | null
  aoTrocarCliente: () => void
  aoCriado: (codigo: string) => void
  aoLancar: (() => void) | undefined
  aoFechar: () => void
}

function EtapaPedido({ clienteId, clienteNome, suspeito, aoTrocarCliente, aoCriado, aoLancar, aoFechar }: EtapaProps) {
  const cardapio = useCardapioPedivel(true)
  const regras = useRegrasEncomenda(true)
  const enderecos = useEnderecosDoCliente(clienteId)
  const criarEndereco = useCriarEndereco()
  const criar = useCriarPedido()

  // Abre na última escolha da dona; sem escolha, em Entrega quando a loja tem zona de entrega.
  const temZona = useLojaTemZonaDeEntrega(true)
  const [escolhida, setEscolhida] = useState<'entrega' | 'retirada' | null>(() => lerModalidadeLembrada())
  const modalidade = escolhida ?? (temZona ? 'entrega' : 'retirada')
  const setModalidade = (m: 'entrega' | 'retirada') => {
    setEscolhida(m)
    lembrarModalidade(m)
  }
  // O endereço já vem escolhido: o último usado (a api ordena pelo uso). "Informar outro endereço" é ''.
  const [enderecoEscolhido, setEnderecoId] = useState<string | null>(null)
  const enderecoId = enderecoEscolhido ?? enderecos.data?.itens[0]?.id ?? ''
  const [novoEndereco, setNovoEndereco] = useState({ logradouro: '', numero: '', bairro: '' })
  const [taxa, setTaxa] = useState<number | null>(null)
  const [linhas, setLinhas] = useState<readonly Linha[]>([])
  const [linhaAberta, setLinhaAberta] = useState<number | null>(null)
  // A forma começa na última que o cliente usou (se houver); a dona troca quando quiser.
  const detalhe = useClienteDetalhe(clienteId)
  const [formaEscolhida, setForma] = useState<Forma | null>(null)
  const forma: Forma = formaEscolhida ?? detalhe.data?.resumo_pedidos.ultima_forma_pagamento ?? 'dinheiro'
  const [trocoPara, setTrocoPara] = useState<number | null>(null)
  const [observacao, setObservacao] = useState('')
  const [encomendaMarcada, setEncomendaMarcada] = useState(false)
  const [dia, setDia] = useState('')
  const [hora, setHora] = useState('')
  const [sinal, setSinal] = useState<number | null>(null)
  const [formaSinal, setFormaSinal] = useState<FormaPagamentoChave>('dinheiro')
  const [erro, setErro] = useState<string | null>(null)
  const [chaveIdem] = useState(() => crypto.randomUUID())

  const daBusca = useMemo<ItemDaBusca[]>(
    () => (cardapio.data?.categorias ?? []).flatMap((c) => c.itens.filter((i) => i.pedivel).map((item) => ({ item, categoria: c.nome }))),
    [cardapio.data],
  )
  const itens = useMemo(() => new Map(daBusca.map((i) => [i.item.id, i.item])), [daBusca])
  // Item "só por encomenda" no pedido: abre direto como encomenda e a dona não consegue desmarcar.
  const nomesSoEncomenda = linhas
    .map((l) => itens.get(l.itemId))
    .filter((i): i is ItemResolvido => i?.so_encomenda === true)
    .map((i) => i.nome)
  const forcaEncomenda = nomesSoEncomenda.length > 0
  const encomenda = encomendaMarcada || forcaEncomenda

  // Endereco salvo: o servidor resolve pelo id. Endereco digitado: espera a pessoa parar de digitar
  // (a resolucao pode geocodificar) e manda o texto. So o bairro: resolve pelo bairro.
  const digitado = useAtrasado(novoEndereco, 700)
  const local: LocalDaEntrega | null =
    modalidade !== 'entrega'
      ? null
      : enderecoId !== ''
        ? { enderecoId }
        : digitado.logradouro.trim().length >= 3
          ? {
              endereco: {
                logradouro: digitado.logradouro.trim(),
                ...(digitado.numero.trim() ? { numero: digitado.numero.trim() } : {}),
                ...(digitado.bairro.trim() ? { bairro: digitado.bairro.trim() } : {}),
              },
            }
          : digitado.bairro.trim()
            ? { bairro: digitado.bairro.trim() }
            : null
  const zona = useTaxaDaEntrega(local)
  const taxaSugerida = zona.data && !zona.data.fora_da_area ? zona.data.taxa_cliente_centavos : null
  const semCoordenada = zona.data?.fora_da_area === true && zona.data.sem_coordenada === true
  const taxaFinal = modalidade === 'entrega' ? (taxa ?? taxaSugerida ?? 0) : 0

  const subtotal = linhas.reduce((s, l) => {
    const it = itens.get(l.itemId)
    return it ? s + precoUnitario(it, l.opcoes) * l.quantidade : s
  }, 0)
  const total = subtotal + taxaFinal
  const antecedencia = regras.data?.agendamento.antecedencia_min_horas ?? null
  const pct = regras.data?.agendamento.sinal_percentual ?? null
  const sinalSugerido = pct ? Math.round((total * pct) / 100) : null
  const fiado = forma === 'fiado'
  // Prévia do pedido ainda não salvo: a api refaz a conta (dinheiro_do_pedido) ao criar.
  const troco = !fiado && forma === 'dinheiro' && trocoPara != null && trocoPara > total ? trocoPara - total : null

  async function enviar() {
    setErro(null)
    if (linhas.length === 0) return setErro('Adicione ao menos um item.')
    for (const l of linhas) {
      const it = itens.get(l.itemId)
      const falta = it && faltando(it, l)[0]
      if (it && falta) {
        setLinhaAberta(l.chave)
        return setErro(`Escolha as opções de "${falta.nome}" em ${tituloDaLinha(it, l).nome}.`)
      }
    }
    if (encomenda && (!dia || !hora)) return setErro('Informe o dia e a hora da encomenda.')
    if (forma === 'dinheiro' && trocoPara != null && trocoPara < total) return setErro('O troco precisa ser maior ou igual ao total.')

    let endId: string | undefined = enderecoId || undefined
    if (modalidade === 'entrega' && !endId) {
      if (!novoEndereco.logradouro.trim()) return setErro('Informe o endereço da entrega.')
      try {
        const e = await criarEndereco.mutateAsync({
          clienteId,
          body: {
            logradouro: novoEndereco.logradouro.trim(),
            ...(novoEndereco.numero.trim() ? { numero: novoEndereco.numero.trim() } : {}),
            ...(novoEndereco.bairro.trim() ? { bairro: novoEndereco.bairro.trim() } : {}),
          },
        })
        endId = e.id
      } catch (e) {
        return setErro(e instanceof ApiError ? e.message : 'Não foi possível salvar o endereço.')
      }
    }

    const corpo: PedidoCriarManualEntrada = {
      cliente_id: clienteId,
      modalidade,
      taxa_entrega_centavos: taxaFinal,
      ...(fiado ? { fiado: true } : { forma_pagamento: forma }),
      ...(forma === 'dinheiro' && trocoPara != null ? { troco_para_centavos: trocoPara } : {}),
      ...(endId ? { endereco_id: endId } : {}),
      ...(observacao.trim() ? { observacao: observacao.trim() } : {}),
      itens: linhas.map((l) => ({
        item_id: l.itemId,
        quantidade: l.quantidade,
        opcoes_ids: [...l.opcoes],
        ...(l.observacao.trim() ? { observacao: l.observacao.trim() } : {}),
      })),
      ...(encomenda ? { agendado_para: paraIsoSaoPaulo(dia, hora), ...(sinal ? { sinal_centavos: sinal, sinal_forma: formaSinal } : {}) } : {}),
      chave_idempotencia: chaveIdem,
    }
    aoLancar?.()
    criar.mutate(corpo, {
      onSuccess: (p) => aoCriado(p.codigo),
      onError: (e) => setErro(e instanceof ApiError ? e.message : 'Não foi possível lançar o pedido.'),
    })
  }

  return (
    <div className="grid gap-4 text-sm">
      {suspeito && <AlertaClienteSuspeito motivo={suspeito.motivo} />}
      <div className="flex items-center justify-between gap-2">
        <p>
          Cliente: <b>{clienteNome}</b>
        </p>
        <Button variante="secondary" onClick={aoTrocarCliente}>
          Trocar
        </Button>
      </div>

      <div data-guia="pedidos.novo-modalidade" className="w-fit max-w-full">
        <SegmentedControl ariaLabel="Entrega ou retirada" value={modalidade} onChange={setModalidade} options={OPCOES_MODALIDADE} />
      </div>

      {modalidade === 'entrega' && (
        <section className="grid items-start gap-2 md:grid-cols-[1fr_180px]">
          <div className="grid gap-2">
          {(enderecos.data?.itens.length ?? 0) > 0 && (
            <Field label="Endereço do cliente">
              <Select
                value={enderecoId}
                onChange={setEnderecoId}
                options={[
                  { value: '', label: 'Informar outro endereço' },
                  ...(enderecos.data?.itens.map((e) => ({
                    value: e.id,
                    label: `${e.logradouro}${e.numero ? `, ${e.numero}` : ''}${e.bairro ? ` - ${e.bairro}` : ''}`,
                  })) ?? []),
                ]}
              />
            </Field>
          )}
          {enderecoId === '' && (
            <div className="grid grid-cols-[1fr_88px] gap-2 md:grid-cols-[1fr_88px_1fr]">
              <Field label="Rua">
                <Input value={novoEndereco.logradouro} onChange={(e) => setNovoEndereco((v) => ({ ...v, logradouro: e.target.value }))} />
              </Field>
              <Field label="Número">
                <Input value={novoEndereco.numero} onChange={(e) => setNovoEndereco((v) => ({ ...v, numero: e.target.value }))} />
              </Field>
              <div className="col-span-2 md:col-span-1">
                <Field label="Bairro">
                  <Input value={novoEndereco.bairro} onChange={(e) => setNovoEndereco((v) => ({ ...v, bairro: e.target.value }))} />
                </Field>
              </div>
            </div>
          )}
          {semCoordenada && (
            <Banner tom="atencao">
              Não consegui achar este endereço no mapa, então não sei a zona. Digite a taxa da entrega ou confira a rua e o bairro.
            </Banner>
          )}
          {zona.data?.fora_da_area === true && !semCoordenada && (
            <Banner tom="atencao">
              Este endereço está fora da área de entrega. Confira o bairro ou digite a taxa.
            </Banner>
          )}
          </div>
          <Field label="Taxa de entrega" dica="Vem da zona do endereço. Você pode corrigir o valor.">
            <MoneyInput value={taxa ?? taxaSugerida} onChange={setTaxa} aria-label="Taxa de entrega" />
          </Field>
        </section>
      )}

      <section data-guia="pedidos.novo-itens" className="grid gap-3">
        <h3 className="text-sm font-bold text-tinta">Itens</h3>
        {cardapio.isPending && (
          <div aria-busy="true" aria-label="Carregando itens do cardápio">
            <Skeleton className="h-11" />
          </div>
        )}
        {cardapio.isError && (
          <div className="grid gap-2">
            <Banner tom="erro">Não foi possível carregar o cardápio.</Banner>
            <Button variante="secondary" onClick={() => void cardapio.refetch()}>
              Tentar de novo
            </Button>
          </div>
        )}
        {cardapio.isSuccess && itens.size === 0 && (
          <Banner tom="info">Nenhum item disponível no cardápio. Cadastre ou ative itens no Cardápio.</Banner>
        )}
        {itens.size > 0 && (
          <ItensDoPedido itens={daBusca} linhas={linhas} aoMudarLinhas={setLinhas} aberta={linhaAberta} aoAbrir={setLinhaAberta} subtotal={subtotal} />
        )}
      </section>

      <div className="grid items-start gap-4 md:grid-cols-2">
      <section data-guia="pedidos.novo-pagamento" className="grid gap-2">
        <Field label="Forma de pagamento">
          <Select value={forma} onChange={setForma} options={OPCOES_PAGAMENTO} />
        </Field>
        {forma === 'dinheiro' && (
          <Field label="Troco para quanto? (deixe vazio se não precisa)">
            <MoneyInput value={trocoPara} onChange={setTrocoPara} aria-label="Troco para" />
          </Field>
        )}
        {fiado && <p className="text-tinta-2">O pedido entra em "Quem deve" no Caixa. Dê baixa quando o cliente pagar.</p>}
        {forma === 'dinheiro' && trocoPara != null && trocoPara < total && (
          <Banner tom="atencao">
            O troco é para menos que o total do pedido ({formatarCentavos(total)}). Corrija o valor ou deixe vazio.
          </Banner>
        )}
        {troco != null && <p className="text-tinta-2">Levar {formatarCentavos(troco)} de troco.</p>}
        <Field label="Observação do pedido">
          <Textarea rows={2} value={observacao} onChange={(e) => setObservacao(e.target.value)} />
        </Field>
      </section>

      <section className="grid gap-2">
        <CaixaMarcar
          className="min-h-11 text-base font-bold"
          rotulo="É uma encomenda (entrega em outra data)"
          checked={encomenda}
          disabled={forcaEncomenda}
          onChange={(e) => setEncomendaMarcada(e.target.checked)}
        />
        {forcaEncomenda && (
          <p className="text-tinta-2">
            {[...new Set(nomesSoEncomenda)].join(', ')} só sai por encomenda. Informe o dia e a hora da entrega.
          </p>
        )}
        {encomenda && (
          <>
            {antecedencia != null && antecedencia > 0 && (
              <p className="text-tinta-2">Esta loja pede {antecedencia} horas de antecedência.</p>
            )}
            <div className="grid grid-cols-2 gap-2">
              <Field label="Dia">
                <DateInput value={dia} onChange={(e) => setDia(e.target.value)} />
              </Field>
              <Field label="Hora">
                <Input type="time" value={hora} onChange={(e) => setHora(e.target.value)} />
              </Field>
            </div>
            <Field
              label="Sinal recebido"
              dica={sinalSugerido ? `A loja cobra ${pct}% de sinal: ${formatarCentavos(sinalSugerido)}.` : undefined}
            >
              <MoneyInput value={sinal} onChange={setSinal} aria-label="Sinal recebido" />
            </Field>
            {sinal != null && sinal > 0 && (
              <Field label="Forma do sinal">
                <Select value={formaSinal} onChange={setFormaSinal} options={OPCOES_FORMA_SINAL} />
              </Field>
            )}
            {sinal != null && sinal > 0 && <p className="text-tinta-2">Falta receber: {formatarCentavos(Math.max(0, total - sinal))}.</p>}
          </>
        )}
      </section>

      </div>

      {/* Rodapé fixo: no celular o formulário é longo e o botão ficava no fim da rolagem
          (cida-r2-p3-lancar-rolagem). Total, erro e ações ficam sempre à vista.
          O -bottom-6 anula o p-6 da janela: com bottom-0 sobravam 24 px por onde o conteúdo aparecia. */}
      <div
        data-testid="rodape-lancar"
        className="sticky -bottom-6 z-10 -mx-6 -mb-6 grid gap-2 border-t border-linha bg-cartao px-6 pb-4 pt-3"
      >
        <p className="text-base font-bold tabular-nums">
          Total: {formatarCentavos(total)}
          {taxaFinal > 0 && <span className="text-sm font-normal text-tinta-2"> (com entrega de {formatarCentavos(taxaFinal)})</span>}
        </p>
        {erro && <Banner tom="erro">{erro}</Banner>}
        <div className="flex gap-2">
          <Button variante="secondary" onClick={aoFechar}>
            Cancelar
          </Button>
          <Button data-guia="pedidos.novo-lancar" className="flex-1" loading={criar.isPending || criarEndereco.isPending} onClick={() => void enviar()}>
            Lançar pedido
          </Button>
        </div>
      </div>
    </div>
  )
}
