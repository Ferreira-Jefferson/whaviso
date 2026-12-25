// Dialog de cadastro/edicao de uma zona de entrega. O tipo (bairro, polígono ou raio) so se
// escolhe na criacao; na edicao ele e fixo (a api nao troca o tipo). Valores em CENTAVOS
// (MoneyInput); pedido minimo e frete gratis vazios = sem regra (null).
import { useState } from 'react'
import { ApiError } from '@/shared/api_client'
import { Banner, Button, ConfirmDialog, Dialog, Field, Input, MoneyInput, SegmentedControl, useToast } from '@/shared/ui'
import { ehSaltoGrande } from '@/shared/ui/centavosDeTexto'
import { brl } from '@/shared/format'
import { AvisoSoDestaLoja } from '@/shared/trazer_de_loja'
import { SeletorArea, useCentroLoja, type AreaGeo } from '@/shared/mapa'
import type { ZonaNova, ZonaPatch } from '@/shared/contracts/_generated/zonas_entrega'
import { useAlternarZona, useAtualizarZona, useCobrancaZonas, useCriarZona, type Zona } from './api'
import { DESCRICAO_TIPO, ROTULO_TIPO, type TipoZona } from './estados'

interface Props {
  aberto: boolean
  /** null = zona nova; preenchido = edicao daquela zona. */
  zona: Zona | null
  aoFechar: () => void
}

const TIPOS: ReadonlyArray<{ value: TipoZona; label: string }> = (['bairro', 'raio', 'poligono'] as const).map(
  (t) => ({ value: t, label: ROTULO_TIPO[t] }),
)

export function ZonaDialog({ aberto, zona, aoFechar }: Props) {
  return (
    <Dialog aberto={aberto} onFechar={aoFechar} titulo={zona ? 'Editar zona' : 'Nova zona'} className="max-w-lg">
      {aberto && <Formulario key={zona?.id ?? 'nova'} zona={zona} aoFechar={aoFechar} />}
    </Dialog>
  )
}

function mensagem(e: unknown, padrao: string): string {
  return e instanceof ApiError ? e.message : padrao
}

type AreaLida =
  | { raio: { centro: { lat: number; lng: number }; metros: number } }
  | { poligono: { type: 'Polygon'; coordinates: [number, number][][] } }
  | { erro: string }

function Formulario({ zona, aoFechar }: { zona: Zona | null; aoFechar: () => void }) {
  const ehEdicao = zona != null
  const [tipo, setTipo] = useState<TipoZona>(zona?.tipo ?? 'bairro')
  const [nome, setNome] = useState(zona?.nome ?? '')
  const [bairro, setBairro] = useState(zona?.bairro ?? '')
  const areaRaio = zona?.area && 'metros' in zona.area ? zona.area : null
  const areaPoligono = zona?.area && 'coordinates' in zona.area ? zona.area : null
  const [area, setArea] = useState<AreaGeo | null>(() => {
    if (areaRaio) return { tipo: 'raio', centro: areaRaio.centro, metros: areaRaio.metros }
    if (areaPoligono) return { tipo: 'poligono', anel: areaPoligono.coordinates[0] ?? [] }
    return null
  })
  const centro = useCentroLoja().data
  const [taxa, setTaxa] = useState<number | null>(zona?.taxa_cliente_centavos ?? null)
  // Zona nova abre com o valor padrão da loja; `undefined` = a dona ainda não mexeu no campo.
  const padraoMotoboy = useCobrancaZonas().data?.valor_motoboy_padrao_centavos ?? null
  const [motoboyDigitado, setValorMotoboy] = useState<number | null | undefined>(
    zona ? (zona.valor_motoboy_centavos ?? null) : undefined,
  )
  const valorMotoboy = motoboyDigitado === undefined ? padraoMotoboy : motoboyDigitado
  const [minimo, setMinimo] = useState<number | null>(zona?.pedido_minimo_centavos ?? null)
  const [freteGratis, setFreteGratis] = useState<number | null>(zona?.frete_gratis_acima_centavos ?? null)
  const [erro, setErro] = useState<string | null>(null)
  const [confirmarDesativar, setConfirmarDesativar] = useState(false)
  // Salto grande de valor na edição: pede confirmação antes de enviar (patricia-r13-001).
  const [saltos, setSaltos] = useState<string[] | null>(null)

  const criar = useCriarZona()
  const atualizar = useAtualizarZona()
  const alternar = useAlternarZona()
  const { mostrarToast } = useToast()
  const salvando = criar.isPending || atualizar.isPending

  /** Monta a area geometrica do tipo atual, ou devolve a mensagem de erro de validacao. */
  function lerArea(): AreaLida {
    if (tipo === 'raio') {
      if (!area || area.tipo !== 'raio') return { erro: 'Defina o centro e o raio no mapa.' }
      const m = Math.round(area.metros)
      if (!Number.isInteger(m) || m < 1) return { erro: 'Defina um raio de ao menos 1 metro no mapa.' }
      return { raio: { centro: area.centro, metros: m } }
    }
    if (!area || area.tipo !== 'poligono' || area.anel.length < 4) {
      return { erro: 'Desenhe a área no mapa (ao menos 3 pontos).' }
    }
    return { poligono: { type: 'Polygon', coordinates: [area.anel] } }
  }

  function salvar(confirmado = false) {
    // Na zona por bairro o nome é opcional: vazio usa o próprio bairro.
    if (tipo === 'bairro' && bairro.trim().length === 0) return setErro('Informe o bairro.')
    const nomeLimpo = nome.trim() || (tipo === 'bairro' ? bairro.trim() : '')
    if (nomeLimpo.length === 0) return setErro('Informe o nome da zona.')
    if (taxa == null) return setErro('Informe a taxa cobrada do cliente (pode ser R$ 0,00).')
    const area = tipo === 'bairro' ? null : lerArea()
    if (area && 'erro' in area) return setErro(area.erro)
    setErro(null)

    if (ehEdicao && !confirmado) {
      const campos: Array<[string, number | null, number | null]> = [
        ['Taxa cobrada do cliente', zona.taxa_cliente_centavos, taxa],
        ['Valor pago ao motoboy', zona.valor_motoboy_centavos, valorMotoboy],
        ['Pedido mínimo', zona.pedido_minimo_centavos, minimo],
        ['Frete grátis acima de', zona.frete_gratis_acima_centavos, freteGratis],
      ]
      const lista = campos
        .filter(([, antes, novo]) => ehSaltoGrande(antes, novo))
        .map(([rotulo, antes, novo]) => `${rotulo}: era ${brl(antes ?? 0)} e agora vale ${brl(novo ?? 0)}`)
      if (lista.length > 0) return setSaltos(lista)
    }

    const valores = {
      taxa_cliente_centavos: taxa,
      valor_motoboy_centavos: valorMotoboy ?? 0,
      pedido_minimo_centavos: minimo,
      frete_gratis_acima_centavos: freteGratis,
    }
    const aoErro = (e: unknown) => setErro(mensagem(e, 'Não foi possível salvar a zona.'))

    if (!ehEdicao) {
      let corpo: ZonaNova
      if (tipo === 'bairro') corpo = { tipo, nome: nomeLimpo, bairro: bairro.trim(), ...valores }
      else if (area && 'raio' in area) corpo = { tipo: 'raio', nome: nomeLimpo, ...area.raio, ...valores }
      else if (area && 'poligono' in area) corpo = { tipo: 'poligono', nome: nomeLimpo, area: area.poligono, ...valores }
      else return
      criar.mutate(corpo, {
        onSuccess: () => {
          mostrarToast('Zona criada.', { tom: 'sucesso' })
          aoFechar()
        },
        onError: aoErro,
      })
      return
    }

    const patch: ZonaPatch = { ...valores, nome: nomeLimpo }
    if (zona.tipo === 'bairro') patch.bairro = bairro.trim()
    else if (area && 'raio' in area) patch.area = area.raio
    else if (area && 'poligono' in area) patch.area = area.poligono
    atualizar.mutate(
      { id: zona.id, patch },
      {
        onSuccess: () => {
          mostrarToast('Zona atualizada.', { tom: 'sucesso' })
          aoFechar()
        },
        onError: aoErro,
      },
    )
  }

  function alternarAtivo() {
    if (!zona) return
    alternar.mutate(
      { id: zona.id, ativar: !zona.ativo },
      {
        onSuccess: () => {
          mostrarToast(zona.ativo ? 'Zona desativada.' : 'Zona reativada.', { tom: 'sucesso' })
          setConfirmarDesativar(false)
          aoFechar()
        },
        onError: (e) => {
          setConfirmarDesativar(false)
          setErro(mensagem(e, 'Não foi possível mudar a situação da zona.'))
        },
      },
    )
  }

  return (
    <div className="flex flex-col gap-5 text-left">
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          salvar(false)
        }}
      >
        {!ehEdicao && (
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-tinta">Como a zona é definida</span>
            <SegmentedControl value={tipo} onChange={setTipo} options={TIPOS} ariaLabel="Tipo da zona" />
            <p className="text-xs text-tinta-2">{DESCRICAO_TIPO[tipo]}</p>
          </div>
        )}
        {ehEdicao && <p className="text-xs text-tinta-2">Tipo: {ROTULO_TIPO[zona.tipo]} (não muda depois de criada).</p>}

        <Field label={tipo === 'bairro' ? 'Nome da zona (opcional)' : 'Nome da zona'} dica={tipo === 'bairro' ? 'Opcional. Vazio usa o nome do bairro.' : undefined}>
          <Input value={nome} onChange={(e) => setNome(e.target.value)} maxLength={80} autoFocus placeholder="Ex.: Centro" />
        </Field>

        {tipo === 'bairro' && (
          <Field label="Bairro" dica="Comparado sem acento e sem diferenciar maiúsculas. Dois bairros ativos iguais não são permitidos.">
            <Input value={bairro} onChange={(e) => setBairro(e.target.value)} maxLength={80} placeholder="Ex.: Vila Madalena" />
          </Field>
        )}

        {tipo !== 'bairro' && (
          <Field
            grupo
            label={tipo === 'raio' ? 'Área de entrega (raio)' : 'Área de entrega (polígono)'}
            dica={
              tipo === 'raio'
                ? 'Arraste a borda do círculo ou digite os km.'
                : 'Clique no mapa para desenhar a área.'
            }
          >
            <SeletorArea modo={tipo} valor={area} onChange={setArea} centroLoja={centro} />
          </Field>
        )}

        <div className="flex flex-col gap-4 border-t border-linha pt-4">
          <p className="text-sm font-medium text-tinta">Valores desta zona</p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Taxa cobrada do cliente" dica="Quanto o cliente paga de entrega nesta zona.">
              <MoneyInput value={taxa} onChange={setTaxa} />
            </Field>
            <Field label="Valor pago ao motoboy" dica="Opcional. Quanto o motoboy recebe por entrega nesta zona. Vazio vale R$ 0,00.">
              <MoneyInput value={valorMotoboy} onChange={setValorMotoboy} />
            </Field>
          </div>
        </div>

        <div className="flex flex-col gap-4 border-t border-linha pt-4">
          <p className="text-sm font-medium text-tinta">Regras opcionais</p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Pedido mínimo " dica="Deixe vazio para não ter pedido mínimo.">
              <MoneyInput value={minimo} onChange={setMinimo} />
            </Field>
            <Field label="Frete grátis acima de " dica="Pedidos a partir deste valor não pagam a taxa. Deixe vazio para não ter frete grátis.">
              <MoneyInput value={freteGratis} onChange={setFreteGratis} />
            </Field>
          </div>
        </div>

        {ehEdicao && zona.pedidos_em_aberto > 0 && (
          <Banner tom="info">
            {zona.pedidos_em_aberto === 1
              ? 'Há 1 pedido em andamento nesta zona.'
              : `Há ${zona.pedidos_em_aberto} pedidos em andamento nesta zona.`}{' '}
            Eles mantêm o valor de quando foram criados.
          </Banner>
        )}

        {erro && <Banner tom="erro">{erro}</Banner>}

        <div className="flex flex-wrap gap-2">
          <Button type="submit" loading={salvando}>
            {ehEdicao ? 'Salvar' : 'Criar zona'}
          </Button>
          <Button type="button" variante="secondary" disabled={salvando} onClick={aoFechar}>
            Cancelar
          </Button>
          {ehEdicao && (
            <Button
              type="button"
              variante={zona.ativo ? 'ghost' : 'secondary'}
              disabled={salvando}
              className="ml-auto"
              onClick={() => (zona.ativo ? setConfirmarDesativar(true) : alternarAtivo())}
            >
              {zona.ativo ? 'Desativar' : 'Reativar'}
            </Button>
          )}
        </div>
      </form>

      <ConfirmDialog
        aberto={saltos !== null}
        titulo="Confirmar os valores?"
        textoConfirmar="Salvar mesmo assim"
        onConfirmar={() => {
          setSaltos(null)
          salvar(true)
        }}
        onCancelar={() => setSaltos(null)}
      >
        <ul className="list-disc pl-5">{saltos?.map((l) => <li key={l}>{l}</li>)}</ul>
        <p className="mt-2">Se faltou a vírgula, volte e corrija o valor.</p>
      </ConfirmDialog>

      {ehEdicao && (
        <ConfirmDialog
          aberto={confirmarDesativar}
          titulo="Desativar zona?"
          textoConfirmar="Desativar"
          variante="destructive"
          carregando={alternar.isPending}
          onConfirmar={alternarAtivo}
          onCancelar={() => setConfirmarDesativar(false)}
        >
          Endereços desta zona deixam de ser atendidos até você reativá-la. Pedidos em andamento não mudam.
          <AvisoSoDestaLoja />
        </ConfirmDialog>
      )}
    </div>
  )
}
