// Console do operador: usuarios da Whaviso (donos de restaurante, equipe deles ou equipe interna).
// Abas "Contas" (lista + ficha) e "Equipe Whaviso" (operadores, so admin). So metadado: nunca
// conteudo de loja.
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { PageHeader, Tabs, type TabItem } from '@/shared/ui'
import { PainelContas } from '../components/PainelContas'
import { PainelEquipe } from '../components/PainelEquipe'

export default function Usuarios() {
  const [aba, setAba] = useState('contas')
  // O painel abre a conta por `?conta=<id>` (cadastro incompleto, trial e número com problema).
  const [params, setParams] = useSearchParams()
  const contaInicial = params.get('conta')
  // Fechar a ficha tira `?conta=` da URL; senão a ficha reabre ao trocar de aba e voltar (helena-r11-003).
  const limparConta = () =>
    setParams(
      (atual) => {
        const novo = new URLSearchParams(atual)
        novo.delete('conta')
        return novo
      },
      { replace: true },
    )
  const abas: ReadonlyArray<TabItem> = [
    { id: 'contas', rotulo: 'Contas', conteudo: <PainelContas contaInicial={contaInicial} aoFecharConta={limparConta} /> },
    { id: 'equipe', rotulo: 'Equipe Whaviso', conteudo: <PainelEquipe /> },
  ]
  return (
    <div>
      <PageHeader titulo="Usuários" descricao="Restaurantes que usam a Whaviso e a equipe que opera a plataforma." />
      <Tabs itens={abas} ativa={aba} aoMudar={setAba} ariaLabel="Seções de usuários" />
    </div>
  )
}
