// Pagamentos da loja (/pagamentos): cobrancas Pix e a chave Pix. Duas secoes via SegmentedControl.
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { useTituloComLoja } from '@/shared/tenant'
import { PageHeader, SegmentedControl } from '@/shared/ui'
import { ListaPagamentos } from '../components/ListaPagamentos'
import { PixConfig } from '../components/PixConfig'
import { PagamentoConfig } from '../components/PagamentoConfig'

type Aba = 'cobrancas' | 'chave' | 'recebimento'

const ABAS = [
  { value: 'cobrancas', label: 'Cobranças' },
  { value: 'chave', label: 'Chave Pix' },
  { value: 'recebimento', label: 'Recebimento' },
] as const

export default function Pagamentos() {
  // Chegou de /pagamentos?aba=pix (link "Cadastrar chave Pix" dos primeiros passos): abre a aba Chave Pix (cida-r10-002).
  const [params] = useSearchParams()
  const [aba, setAba] = useState<Aba>(params.get('aba') === 'pix' ? 'chave' : 'cobrancas')
  const titulo = useTituloComLoja('Pagamentos')

  return (
    <div>
      <PageHeader titulo={titulo} descricao="Pix dos pedidos: acompanhe as cobranças e configure o recebimento." />
      <div className="mb-4">
        <SegmentedControl ariaLabel="Seção de pagamentos" value={aba} onChange={setAba} options={ABAS} />
      </div>
      {aba === 'cobrancas' && <ListaPagamentos />}
      {aba === 'chave' && <PixConfig />}
      {aba === 'recebimento' && <PagamentoConfig />}
    </div>
  )
}
