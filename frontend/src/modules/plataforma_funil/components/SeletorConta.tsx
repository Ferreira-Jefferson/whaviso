// Escolha de conta por busca de nome (>= 2 letras) para vincular o prospecto. So nome e situacao.
import { useState } from 'react'
import { Badge, SeletorBusca } from '@/shared/ui'
import { useBuscaContas } from '../api'

const ROTULO_SITUACAO = {
  trial: 'Em teste',
  ativa: 'Ativa',
  suspensa: 'Suspensa',
  cancelada: 'Cancelada',
  sem_assinatura: 'Sem assinatura',
} as const

export interface ContaEscolhida {
  id: string
  nome: string
}

export function SeletorConta({
  escolhida,
  onEscolher,
}: {
  escolhida: ContaEscolhida | null
  onEscolher: (c: ContaEscolhida | null) => void
}) {
  const [termo, setTermo] = useState('')
  const busca = useBuscaContas(termo)
  const itens = busca.data?.itens ?? []

  return (
    <SeletorBusca
      rotulo="Buscar conta"
      placeholder="Buscar conta pelo nome do restaurante"
      escolhido={escolhida}
      rotuloLimpar="Trocar conta"
      aoLimpar={() => onEscolher(null)}
      aoBuscar={setTermo}
      itens={itens.map((c) => ({
        id: c.id,
        nome: c.nome,
        extra: <Badge tom={c.situacao === 'ativa' ? 'sucesso' : 'neutro'}>{ROTULO_SITUACAO[c.situacao]}</Badge>,
      }))}
      carregando={busca.isFetching}
      textoVazio="Nenhuma conta com esse nome."
      aoEscolher={(id) => {
        const c = itens.find((x) => x.id === id)
        if (c) onEscolher({ id: c.id, nome: c.nome })
      }}
    />
  )
}
