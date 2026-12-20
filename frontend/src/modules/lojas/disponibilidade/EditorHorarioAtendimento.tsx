// Editor do horario de atendimento (pedido ao vivo), uma lista por dia da semana. Cada faixa e
// uma linha persistida no servidor (tem id): editar abre/fecha e PATCH; "Remover" desativa (nada
// e apagado); faixa inativa pode ser reativada. Faixa que cruza a meia-noite tem fecha <= abre
// (ex.: 18:00 as 02:00). Este e o horario em que a loja aceita pedido ao vivo e o atendente abre
// pedido imediato. Horas sao locais (America/Sao_Paulo); o backend decide, a tela so edita o cadastro.
import { useCallback, useEffect, useRef, useState } from 'react'
import { Plus, RotateCcw, X } from 'lucide-react'
import { ApiError } from '@/shared/api_client'
import { Badge, Button, Input, cn, useToast } from '@/shared/ui'
import { useAtualizarHorario, useCriarHorario, useDesativarHorario, type Horario } from './api'
import { DIAS_SEMANA, ORDEM_DIAS, rotuloFaixa, sugerirProximaFaixa } from './estados'

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/

function msgErro(e: unknown, padrao: string): string {
  if (e instanceof ApiError && e.code === 'horario_sobreposto') {
    return 'Esse horário se sobrepõe a outro período do mesmo dia. Ajuste os horários para não coincidirem.'
  }
  return e instanceof ApiError ? e.message : padrao
}

export function EditorHorarioAtendimento({ itens }: { itens: Horario[] }) {
  const { mostrarToast } = useToast()
  const criar = useCriarHorario()
  const atualizar = useAtualizarHorario()
  const desativar = useDesativarHorario()

  // Rascunho de hora em edicao por faixa (id -> {abre, fecha}); fora dele mostramos o valor do servidor.
  const [rascunho, setRascunho] = useState<Record<string, { abre: string; fecha: string }>>({})
  // Aviso por faixa: o dono precisa saber quando o horario foi salvo ou por que nao foi.
  const [aviso, setAviso] = useState<Record<string, { tipo: 'salvando' | 'salvo' | 'erro'; texto: string }>>({})

  // Erro de adicionar, remover ou reativar período, por dia, fixo na tela: o toast some e o dono ficava sem o motivo.
  const [erroDia, setErroDia] = useState<Record<number, string>>({})

  // O aviso fixo do dia vale até o dono corrigir: qualquer edição ou salvamento bem-sucedido no dia o apaga.
  // A versão por dia descarta resposta atrasada: erro de uma ação antiga não pode reaparecer
  // depois que o dono já editou ou salvou o dia (alerta velho ao lado de "Salvo").
  const versaoDia = useRef<Record<number, number>>({})
  function limparErroDia(dia: number) {
    versaoDia.current[dia] = (versaoDia.current[dia] ?? 0) + 1
    setErroDia((m) => {
      if (!(dia in m)) return m
      const resto = { ...m }
      delete resto[dia]
      return resto
    })
  }

  // Refs: o salvamento automatico roda em timer e no desmonte, entao precisa do valor mais recente.
  const rascunhoRef = useRef(rascunho)
  rascunhoRef.current = rascunho
  const itensRef = useRef(itens)
  itensRef.current = itens
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({})
  const atualizarRef = useRef(atualizar.mutateAsync)
  atualizarRef.current = atualizar.mutateAsync

  const porDia = (dia: number) =>
    itens
      .filter((h) => h.dia_semana === dia)
      .sort((a, b) => a.abre.localeCompare(b.abre) || a.criado_em.localeCompare(b.criado_em))

  const valorFaixa = (h: Horario) => rascunho[h.id] ?? { abre: h.abre, fecha: h.fecha }

  function marcarAviso(id: string, a: { tipo: 'salvando' | 'salvo' | 'erro'; texto: string } | null) {
    setAviso((m) => {
      const resto = { ...m }
      if (a) resto[id] = a
      else delete resto[id]
      return resto
    })
  }

  function limparRascunho(id: string) {
    setRascunho((r) => {
      const resto = { ...r }
      delete resto[id]
      return resto
    })
  }

  // Salva o rascunho da faixa. Hora invalida nao descarta o que o dono digitou: fica o aviso na linha.
  const salvarFaixa = useCallback(
    (id: string, quieto = false) => {
      clearTimeout(timers.current[id])
      delete timers.current[id]
      const atual = rascunhoRef.current[id]
      const h = itensRef.current.find((x) => x.id === id)
      if (!atual || !h) return
      if (atual.abre === h.abre && atual.fecha === h.fecha) {
        // O dono voltou ao valor que já está salvo (ex.: desfez uma edição que deu "Não salvo"):
        // o período mostra "Salvo", senão o alerta some e fica sem confirmação (kenji-r12-003).
        limparRascunho(id)
        marcarAviso(id, { tipo: 'salvo', texto: `Salvo: ${rotuloFaixa(h.abre, h.fecha)}` })
        return
      }
      if (!HHMM.test(atual.abre) || !HHMM.test(atual.fecha)) {
        if (!quieto) marcarAviso(id, { tipo: 'erro', texto: 'Horário ainda incompleto. Não salvo.' })
        return
      }
      if (atual.abre === atual.fecha) {
        marcarAviso(id, { tipo: 'erro', texto: 'Abre e fecha não podem ser iguais. Não salvo.' })
        return
      }
      marcarAviso(id, { tipo: 'salvando', texto: 'Salvando...' })
      atualizarRef
        .current({ id, body: { abre: atual.abre, fecha: atual.fecha } })
        .then(() => {
          marcarAviso(id, { tipo: 'salvo', texto: `Salvo: ${rotuloFaixa(atual.abre, atual.fecha)}` })
          limparErroDia(h.dia_semana)
        })
        .catch((e: unknown) => {
          marcarAviso(id, { tipo: 'erro', texto: `${msgErro(e, 'Não foi possível salvar o horário.')} Não salvo.` })
        })
    },
    [],
  )

  function editarCampo(h: Horario, campo: 'abre' | 'fecha', v: string) {
    const novo = { ...valorFaixa(h), [campo]: v }
    // Atualiza a ref ja, para o timer e o blur enxergarem o valor sem esperar a renderizacao.
    rascunhoRef.current = { ...rascunhoRef.current, [h.id]: novo }
    setRascunho(rascunhoRef.current)
    marcarAviso(h.id, null)
    limparErroDia(h.dia_semana)
    // Salva sozinho pouco depois de parar de digitar: Tab, Esc e fechar a janela nao perdem a hora.
    clearTimeout(timers.current[h.id])
    timers.current[h.id] = setTimeout(() => salvarFaixa(h.id, true), 700)
  }

  // Quando o servidor ja reflete o rascunho, descarta o rascunho (a tela volta a mostrar o servidor).
  useEffect(() => {
    setRascunho((r) => {
      const ids = Object.keys(r).filter((id) => {
        const h = itens.find((x) => x.id === id)
        return !h || (h.abre === r[id]?.abre && h.fecha === r[id]?.fecha)
      })
      if (ids.length === 0) return r
      const resto = { ...r }
      for (const id of ids) delete resto[id]
      return resto
    })
  }, [itens])

  // Ao fechar a aba ou a janela, grava o que ficou pendente em vez de descartar.
  useEffect(() => {
    const t = timers.current
    return () => {
      for (const id of Object.keys(t)) salvarFaixa(id, true)
    }
  }, [salvarFaixa])


  // "Abrir neste dia" só grava depois que a dona confirma o horário escolhido.
  const [abrindoDia, setAbrindoDia] = useState<number | null>(null)
  const [novaFaixa, setNovaFaixa] = useState({ abre: '09:00', fecha: '18:00' })
  const [erroNova, setErroNova] = useState<string | null>(null)

  function iniciarAbertura(dia: number) {
    const ativas = itens.filter((h) => h.dia_semana === dia && h.ativo)
    limparErroDia(dia)
    setErroNova(null)
    setNovaFaixa(sugerirProximaFaixa(ativas))
    setAbrindoDia(dia)
  }

  function confirmarAbertura(dia: number) {
    if (!HHMM.test(novaFaixa.abre) || !HHMM.test(novaFaixa.fecha)) {
      setErroNova('Informe o horário de abertura e de fechamento.')
      return
    }
    if (novaFaixa.abre === novaFaixa.fecha) {
      setErroNova('Abre e fecha não podem ser iguais.')
      return
    }
    setErroNova(null)
    criar.mutate(
      { dia_semana: dia, ...novaFaixa },
      {
        onSuccess: (criada) => {
          setAbrindoDia(null)
          marcarAviso(criada.id, { tipo: 'salvo', texto: `Salvo: ${rotuloFaixa(novaFaixa.abre, novaFaixa.fecha)}` })
        },
        onError: (e) => setErroNova(msgErro(e, 'Não foi possível adicionar o período.')),
      },
    )
  }

  function adicionar(dia: number) {
    // O período novo nasce depois do último do dia, para não sobrepor; o dono só ajusta.
    const ativas = itens.filter((h) => h.dia_semana === dia && h.ativo)
    limparErroDia(dia)
    const versao = versaoDia.current[dia]
    criar.mutate(
      { dia_semana: dia, ...sugerirProximaFaixa(ativas) },
      {
        onError: (e) => {
          if (versaoDia.current[dia] !== versao) return
          avisarDia(dia, msgErro(e, 'Não foi possível adicionar o período.'))
        },
      },
    )
  }

  function avisarDia(dia: number, texto: string) {
    setErroDia((m) => ({ ...m, [dia]: texto }))
    mostrarToast(texto, { tom: 'erro' })
  }

  function remover(h: Horario) {
    desativar.mutate(
      { id: h.id },
      { onError: (e) => avisarDia(h.dia_semana, msgErro(e, 'Não foi possível remover o período.')) },
    )
  }

  function reativar(h: Horario) {
    atualizar.mutate(
      { id: h.id, body: { ativo: true } },
      { onError: (e) => avisarDia(h.dia_semana, msgErro(e, 'Não foi possível reativar o período.')) },
    )
  }

  const idOcupado =
    (atualizar.isPending ? atualizar.variables?.id : undefined) ??
    (desativar.isPending ? desativar.variables?.id : undefined) ??
    null

  return (
    <ul className="flex flex-col divide-y divide-linha rounded-card border border-linha bg-cartao">
      {ORDEM_DIAS.map((dia) => {
        const faixas = porDia(dia)
        const ativas = faixas.filter((h) => h.ativo)
        const inativas = faixas.filter((h) => !h.ativo)
        const rotulo = DIAS_SEMANA[dia]
        return (
          <li key={dia} className="flex flex-col gap-2.5 p-3 sm:flex-row sm:items-start sm:gap-4">
            <div className="flex items-center justify-between gap-2 pt-1.5 sm:w-40 sm:shrink-0">
              <span className="font-medium text-tinta">{rotulo}</span>
              {ativas.length === 0 && <Badge tom="neutro">Fechado</Badge>}
            </div>

            <div className="min-w-0 flex-1">
              {ativas.length === 0 && inativas.length === 0 ? (
                abrindoDia === dia ? (
                  <div className="flex flex-col gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Input
                        type="time"
                        aria-label={`${rotulo}: abre`}
                        value={novaFaixa.abre}
                        onChange={(e) => setNovaFaixa((f) => ({ ...f, abre: e.target.value }))}
                        className="min-h-11 w-32 px-2.5 tabular-nums [color-scheme:light]"
                      />
                      <span className="text-sm text-tinta-2">às</span>
                      <Input
                        type="time"
                        aria-label={`${rotulo}: fecha`}
                        value={novaFaixa.fecha}
                        onChange={(e) => setNovaFaixa((f) => ({ ...f, fecha: e.target.value }))}
                        className="min-h-11 w-32 px-2.5 tabular-nums [color-scheme:light]"
                      />
                    </div>
                    {erroNova && <p role="alert" className="text-sm text-barro">{erroNova}</p>}
                    <div className="flex gap-2">
                      <Button type="button" loading={criar.isPending} onClick={() => confirmarAbertura(dia)} className="min-h-9 px-3 text-sm">
                        Confirmar horário
                      </Button>
                      <Button type="button" variante="secondary" disabled={criar.isPending} onClick={() => setAbrindoDia(null)} className="min-h-9 px-3 text-sm">
                        Cancelar
                      </Button>
                    </div>
                  </div>
                ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <p className="py-2 text-sm text-tinta-2">Sem horário cadastrado.</p>
                  <Button
                    type="button"
                    variante="ghost"
                    onClick={() => iniciarAbertura(dia)}
                    className="min-h-9 px-2 text-sm"
                  >
                    <Plus strokeWidth={1.75} className="size-4" />
                    Abrir neste dia
                  </Button>
                </div>
                )
              ) : (
                <div className="flex flex-col gap-2">
                  {ativas.map((h) => {
                    const v = valorFaixa(h)
                    const ocupada = idOcupado === h.id
                    const cruzaMeiaNoite = v.fecha <= v.abre
                    return (
                      <div key={h.id} className="flex flex-col gap-1">
                        <div className="flex items-center gap-2">
                          <Input
                            type="time"
                            value={v.abre}
                            onChange={(e) => editarCampo(h, 'abre', e.target.value)}
                            onBlur={() => salvarFaixa(h.id)}
                            aria-label={`${rotulo}: abre`}
                            className="min-h-11 min-w-0 flex-1 px-2.5 tabular-nums [color-scheme:light] sm:w-32 sm:flex-none"
                          />
                          <span className="shrink-0 text-sm text-tinta-2" aria-hidden>
                            às
                          </span>
                          <Input
                            type="time"
                            value={v.fecha}
                            onChange={(e) => editarCampo(h, 'fecha', e.target.value)}
                            onBlur={() => salvarFaixa(h.id)}
                            aria-label={`${rotulo}: fecha`}
                            className="min-h-11 min-w-0 flex-1 px-2.5 tabular-nums [color-scheme:light] sm:w-32 sm:flex-none"
                          />
                          <Button
                            type="button"
                            variante="ghost"
                            loading={ocupada && desativar.isPending}
                            aria-label={`Remover período ${rotuloFaixa(v.abre, v.fecha)} de ${rotulo}`}
                            onClick={() => remover(h)}
                            className="min-h-11 shrink-0 px-2"
                          >
                            <X strokeWidth={1.75} className="size-4" />
                          </Button>
                        </div>
                        {aviso[h.id] && (
                          <p
                            role="status"
                            className={cn('text-xs', aviso[h.id]?.tipo === 'erro' ? 'text-barro' : 'text-tinta-2')}
                          >
                            {aviso[h.id]?.texto}
                          </p>
                        )}
                        {cruzaMeiaNoite && (
                          <p className="text-xs text-tinta-2">Termina no dia seguinte.</p>
                        )}
                      </div>
                    )
                  })}

                  {inativas.map((h) => (
                    <div key={h.id} className="flex items-center gap-2 text-sm text-tinta-2">
                      <span className="line-through tabular-nums">{rotuloFaixa(h.abre, h.fecha)}</span>
                      <Button
                        type="button"
                        variante="ghost"
                        loading={idOcupado === h.id && atualizar.isPending}
                        onClick={() => reativar(h)}
                        className="min-h-9 px-2 text-sm"
                      >
                        <RotateCcw strokeWidth={1.75} className="size-4" />
                        Reativar
                      </Button>
                    </div>
                  ))}

                  {erroDia[dia] && (
                    <p role="alert" className="text-sm text-barro">
                      {erroDia[dia]}
                    </p>
                  )}

                  <Button
                    type="button"
                    variante="ghost"
                    loading={criar.isPending && criar.variables?.dia_semana === dia}
                    onClick={() => adicionar(dia)}
                    className="min-h-9 self-start px-2 text-sm"
                  >
                    <Plus strokeWidth={1.75} className="size-4" />
                    {ativas.length === 0 ? 'Abrir neste dia' : 'Mais um período'}
                  </Button>
                </div>
              )}
            </div>
          </li>
        )
      })}
    </ul>
  )
}
