// Console do operador: allowlist de login. Duas abas: quem tentou entrar sem acesso e os e-mails liberados.
import { useState } from 'react'
import { PageHeader, Tabs } from '@/shared/ui'
import { PainelAcessos } from '../components/PainelAcessos'
import { useAcessos } from '../api'

export default function AcessosLogin() {
  const [aba, setAba] = useState('tentativas')
  const pendentes = useAcessos('pendente', 'tentativa').data?.length ?? 0
  const abas = [
    {
      id: 'tentativas',
      rotulo: pendentes > 0 ? `Tentativas de primeiro acesso (${pendentes})` : 'Tentativas de primeiro acesso',
      conteudo: <PainelAcessos modo="tentativas" />,
    },
    { id: 'liberados', rotulo: 'E-mails liberados', conteudo: <PainelAcessos modo="liberados" /> },
  ]
  return (
    <div>
      <PageHeader
        titulo="Acessos de login"
        descricao="Quem tentou entrar sem acesso e os e-mails liberados para criar conta. Aprovar envia um e-mail de boas-vindas."
      />
      <Tabs itens={abas} ativa={aba} aoMudar={setAba} ariaLabel="Seções de acessos de login" />
    </div>
  )
}
