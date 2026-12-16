// /acerto-motoboy: quanto a conta deve a cada motoboy. Tela própria para quem cuida do dinheiro (financeiro)
// e não gerencia a equipe: o cadastro dos motoboys fica em /motoboys.
import { PageHeader } from '@/shared/ui'
import { AcertoDevido } from '../components/AcertoDevido'

export default function AcertoMotoboys() {
  return (
    <div className="animate-rise">
      <PageHeader
        titulo="Acerto do motoboy"
        descricao="Quanto você deve a cada motoboy no período, somando as lojas da conta."
      />
      <AcertoDevido />
    </div>
  )
}
