// Console do operador: cobranca restaurante -> Whaviso. Abas Faturas, Assinaturas e Rotinas.
// Conferencia de pagamento manual na v1 (o operador da baixa na fatura), sem gateway.
import { useState } from 'react'
import { ApiError } from '@/shared/api_client'
import { AreaErroConsole, PageHeader, Tabs, type TabItem } from '@/shared/ui'
import { useAssinaturas } from '../api'
import { SEM_PERMISSAO } from '../components/semPermissao'
import { PainelAssinaturas } from '../components/PainelAssinaturas'
import { PainelFaturas } from '../components/PainelFaturas'
import { PainelRotinas } from '../components/PainelRotinas'

export default function Cobranca() {
  const [aba, setAba] = useState('faturas')
  // Sonda de permissão: a lista de assinaturas sem filtro. Num 403, a tela mostra só o aviso, sem abas
  // nem filtros (helena-r14-003). A consulta é a mesma da aba Assinaturas, então não custa requisição extra.
  const acesso = useAssinaturas(undefined)
  if (acesso.error instanceof ApiError && acesso.error.isForbidden) {
    return (
      <div>
        <PageHeader titulo="Cobrança" descricao="Assinaturas, faturas e suspensão dos restaurantes clientes." />
        <AreaErroConsole semPermissao={SEM_PERMISSAO} erro={acesso.error} aoTentarDeNovo={() => void acesso.refetch()} />
      </div>
    )
  }
  const abas: ReadonlyArray<TabItem> = [
    { id: 'faturas', rotulo: 'Faturas', conteudo: <PainelFaturas /> },
    { id: 'assinaturas', rotulo: 'Assinaturas', conteudo: <PainelAssinaturas /> },
    { id: 'rotinas', rotulo: 'Rotinas', conteudo: <PainelRotinas /> },
  ]
  return (
    <div>
      <PageHeader titulo="Cobrança" descricao="Assinaturas, faturas e suspensão dos restaurantes clientes." />
      <Tabs itens={abas} ativa={aba} aoMudar={setAba} ariaLabel="Seções de cobrança" />
    </div>
  )
}
