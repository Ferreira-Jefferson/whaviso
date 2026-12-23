// Editor do horário de atendimento (pedido ao vivo): a semana inteira num rascunho e um Salvar só.
// Faixa que cruza a meia-noite tem fecha <= abre (ex.: 18:00 às 02:00). O dono edita, copia o dia
// para os outros e grava tudo de uma vez; a tela confere a sobreposição antes de enviar e a api
// fica como guarda. Loja sem horário salvo mostra segunda a sábado como sugestão: só vale depois do
// Salvar. "Remover" desativa a faixa (nada é apagado). Horas são locais (America/Sao_Paulo).
import { useEffect, useRef, useState } from 'react'
import { Copy, Plus, X } from 'lucide-react'
import { ApiError } from '@/shared/api_client'
import { Badge, Button, Input, useToast } from '@/shared/ui'
import { useAtualizarHorario, useCriarHorario, useDesativarHorario, type Horario } from './api'
import { DIAS_SEMANA, ORDEM_DIAS, rotuloFaixa, sugerirProximaFaixa } from './estados'
import {
  errosDaSemana,
  nenhumaFaixaAtiva,
  planoDeGravacao,
  planoVazio,
  semanaDoServidor,
  semanaSugerida,
  type SemanaRascunho,
} from './semana'

function base(itens: Horario[]): SemanaRascunho {
  return nenhumaFaixaAtiva(itens) ? semanaSugerida() : semanaDoServidor(itens)
}

export function EditorHorarioAtendimento({ itens }: { itens: Horario[] }) {
  const { mostrarToast } = useToast()
  const criar = useCriarHorario()
  const atualizar = useAtualizarHorario()
  const desativar = useDesativarHorario()

  const [semana, setSemana] = useState<SemanaRascunho>(() => base(itens))
  const [erros, setErros] = useState<Record<number, string>>({})
  const [erroGeral, setErroGeral] = useState<string | null>(null)
  const [salvo, setSalvo] = useState(false)
  const [salvando, setSalvando] = useState(false)
  // Depois de gravar, o rascunho volta a espelhar o servidor (as faixas novas ganham id).
  const recarregar = useRef(false)

  const semanaRef = useRef(semana)
  semanaRef.current = semana
  const itensAnteriores = useRef(itens)

  // Quando o servidor muda e o dono não tem edição pendente (ou acabou de gravar), o rascunho acompanha.
  useEffect(() => {
    if (salvando) return
    const limpo = planoVazio(planoDeGravacao(itensAnteriores.current, semanaRef.current))
    const eraSugestao = nenhumaFaixaAtiva(itensAnteriores.current)
    itensAnteriores.current = itens
    if (recarregar.current || (limpo && !eraSugestao)) {
      recarregar.current = false
      setSemana(base(itens))
    }
  }, [itens, salvando])

  const plano = planoDeGravacao(itens, semana)
  const sugestao = nenhumaFaixaAtiva(itens)
  const nadaAMudar = planoVazio(plano) && !sugestao

  function editar(mudar: (s: SemanaRascunho) => SemanaRascunho) {
    recarregar.current = false
    setSalvo(false)
    setErros({})
    setErroGeral(null)
    setSemana((s) => mudar(s))
  }

  function mudarCampo(dia: number, i: number, campo: 'abre' | 'fecha', v: string) {
    editar((s) => ({ ...s, [dia]: (s[dia] ?? []).map((f, j) => (j === i ? { ...f, [campo]: v } : f)) }))
  }

  function adicionar(dia: number) {
    editar((s) => {
      const atuais = s[dia] ?? []
      return { ...s, [dia]: [...atuais, { ...sugerirProximaFaixa(atuais) }] }
    })
  }

  function remover(dia: number, i: number) {
    editar((s) => ({ ...s, [dia]: (s[dia] ?? []).filter((_, j) => j !== i) }))
  }

  // Copia só as horas: as faixas copiadas nascem sem id (são novas) e as antigas dos outros dias saem.
  function copiarParaOutros(dia: number) {
    editar((s) => {
      const origem = (s[dia] ?? []).map((f) => ({ abre: f.abre, fecha: f.fecha }))
      const novo: SemanaRascunho = { ...s }
      for (const d of ORDEM_DIAS) if (d !== dia) novo[d] = origem.map((f) => ({ ...f }))
      return novo
    })
  }

  async function salvar() {
    const achados = errosDaSemana(semana)
    if (Object.keys(achados).length > 0) {
      setErros(achados)
      return
    }
    setSalvando(true)
    setErroGeral(null)
    try {
      // Libera espaço antes de ocupar: desativa, muda, cria.
      for (const id of plano.desativar) await desativar.mutateAsync({ id })
      for (const m of plano.mudar) await atualizar.mutateAsync({ id: m.id, body: { abre: m.abre, fecha: m.fecha } })
      for (const c of plano.criar) await criar.mutateAsync(c)
      recarregar.current = true
      setSalvo(true)
      mostrarToast('Horários salvos.')
    } catch (e) {
      // Parte pode ter gravado: o rascunho volta ao que o servidor tem, para não duplicar faixa.
      recarregar.current = true
      setErroGeral(
        `${e instanceof ApiError ? e.message : 'Não foi possível salvar os horários.'} Confira a semana e salve de novo.`,
      )
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {sugestao && (
        <p role="status" className="rounded-card border border-linha bg-cartao p-3 text-sm text-tinta-2">
          Esta loja ainda não tem horário salvo. A semana abaixo é uma sugestão. Ajuste os horários e toque em
          Salvar horários para abrir a loja.
        </p>
      )}

      <ul className="flex flex-col divide-y divide-linha rounded-card border border-linha bg-cartao">
        {ORDEM_DIAS.map((dia) => {
          const faixas = semana[dia] ?? []
          const rotulo = DIAS_SEMANA[dia]
          return (
            <li key={dia} className="flex flex-col gap-2.5 p-3 sm:flex-row sm:items-start sm:gap-4">
              <div className="flex items-center justify-between gap-2 pt-1.5 sm:w-40 sm:shrink-0">
                <span className="font-medium text-tinta">{rotulo}</span>
                {faixas.length === 0 && <Badge tom="neutro">Fechado</Badge>}
              </div>

              <div className="flex min-w-0 flex-1 flex-col gap-2">
                {faixas.map((f, i) => (
                  <div key={f.id ?? `novo-${i}`} className="flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <Input
                        type="time"
                        value={f.abre}
                        onChange={(e) => mudarCampo(dia, i, 'abre', e.target.value)}
                        aria-label={`${rotulo}: abre`}
                        className="min-h-11 min-w-0 flex-1 px-2.5 tabular-nums [color-scheme:light] sm:w-32 sm:flex-none"
                      />
                      <span className="shrink-0 text-sm text-tinta-2" aria-hidden>
                        às
                      </span>
                      <Input
                        type="time"
                        value={f.fecha}
                        onChange={(e) => mudarCampo(dia, i, 'fecha', e.target.value)}
                        aria-label={`${rotulo}: fecha`}
                        className="min-h-11 min-w-0 flex-1 px-2.5 tabular-nums [color-scheme:light] sm:w-32 sm:flex-none"
                      />
                      <Button
                        type="button"
                        variante="ghost"
                        aria-label={`Remover período ${rotuloFaixa(f.abre, f.fecha)} de ${rotulo}`}
                        onClick={() => remover(dia, i)}
                        className="min-h-11 shrink-0 px-2"
                      >
                        <X strokeWidth={1.75} className="size-4" />
                      </Button>
                    </div>
                    {f.fecha <= f.abre && f.fecha !== f.abre && (
                      <p className="text-xs text-tinta-2">Termina no dia seguinte.</p>
                    )}
                  </div>
                ))}

                {erros[dia] && (
                  <p role="alert" className="text-sm text-barro-texto">
                    {erros[dia]}
                  </p>
                )}

                <div className="flex flex-wrap gap-1">
                  <Button
                    type="button"
                    variante="ghost"
                    onClick={() => adicionar(dia)}
                    className="min-h-9 px-2 text-sm"
                  >
                    <Plus strokeWidth={1.75} className="size-4" />
                    {faixas.length === 0 ? 'Abrir neste dia' : 'Mais um período'}
                  </Button>
                  {faixas.length > 0 && (
                    <Button
                      type="button"
                      variante="ghost"
                      aria-label={`Copiar ${rotulo} para os outros dias`}
                      onClick={() => copiarParaOutros(dia)}
                      className="min-h-9 px-2 text-sm"
                    >
                      <Copy strokeWidth={1.75} className="size-4" />
                      Copiar para os outros dias
                    </Button>
                  )}
                </div>
              </div>
            </li>
          )
        })}
      </ul>

      {erroGeral && (
        <p role="alert" className="text-sm text-barro-texto">
          {erroGeral}
        </p>
      )}
      <div className="flex items-center gap-3">
        <Button type="button" loading={salvando} disabled={nadaAMudar} onClick={() => void salvar()}>
          Salvar horários
        </Button>
        {salvo && (
          <p role="status" className="text-sm text-tinta-2">
            Horários salvos.
          </p>
        )}
      </div>
    </div>
  )
}
