// Link só de leitura do motoboy, na ficha dele. O dono gera, copia e manda ao motoboy (que não tem
// login). A URL com o token aparece uma vez, logo após gerar: depois, a lista mostra só o estado.
import { useState } from 'react'
import { ApiError } from '@/shared/api_client'
import { Banner, Button, CopyLinkButton, Select, Skeleton, useToast } from '@/shared/ui'
import { dataHoraPtBR } from '@/shared/format'
import { useGerarLinkMotoboy, useLinksMotoboy, useRevogarLinkMotoboy } from '../api'

const PRAZOS = [
  { value: '1', label: '1 dia' },
  { value: '7', label: '7 dias' },
  { value: '30', label: '30 dias' },
]
const ROTULO_ESTADO = { ativo: 'Ativo', expirado: 'Expirado', revogado: 'Revogado' } as const

export function LinkMotoboy({ pessoaId, lojaId }: { pessoaId: string; lojaId: string }) {
  const links = useLinksMotoboy(pessoaId, lojaId)
  const gerar = useGerarLinkMotoboy(pessoaId, lojaId)
  const revogar = useRevogarLinkMotoboy(pessoaId, lojaId)
  const { mostrarToast } = useToast()
  const [prazo, setPrazo] = useState('7')
  const [novo, setNovo] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  function criar() {
    setErro(null)
    gerar.mutate(
      { validadeDias: Number(prazo) },
      {
        onSuccess: (r) => setNovo(`${window.location.origin}/motoboy/${r.token}`),
        onError: (e) => setErro(e instanceof ApiError ? e.message : 'Não foi possível gerar o link.'),
      },
    )
  }

  function cancelar(id: string) {
    setErro(null)
    revogar.mutate(id, {
      onSuccess: () => {
        setNovo(null)
        mostrarToast('Link cancelado.', { tom: 'sucesso' })
      },
      onError: (e) => setErro(e instanceof ApiError ? e.message : 'Não foi possível cancelar o link.'),
    })
  }

  return (
    <section className="flex flex-col gap-3 rounded-input border border-linha bg-papel-2 p-3" aria-label="Link do motoboy">
      <div>
        <h3 className="text-sm font-semibold text-tinta">Link do motoboy</h3>
        <p className="text-xs text-tinta-2">
          O motoboy abre pelo celular e vê as entregas da semana e o acerto, sem senha. Ele vê o endereço da entrega, o pagamento e o troco da corrida em andamento. Não vê o telefone nem o nome do cliente.
        </p>
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <div className="w-32">
          <Select ariaLabel="Validade do link" value={prazo} onChange={setPrazo} options={PRAZOS} />
        </div>
        <Button type="button" variante="secondary" loading={gerar.isPending} onClick={criar}>
          Gerar link
        </Button>
      </div>
      {novo && (
        <Banner tom="sucesso">
          <div className="flex flex-col gap-2">
            <span>Link gerado. Copie agora e envie ao motoboy: ele não aparece de novo.</span>
            <CopyLinkButton link={novo} rotulo="Link do motoboy" />
          </div>
        </Banner>
      )}
      {erro && <p role="alert" className="text-sm text-barro-texto">{erro}</p>}
      {links.isPending && <Skeleton className="h-10 w-full" />}
      {links.data && links.data.itens.length > 0 && (
        <ul className="flex flex-col gap-1.5 text-xs text-tinta-2">
          {links.data.itens.map((l) => (
            <li key={l.id} className="flex flex-wrap items-center justify-between gap-2">
              <span>
                <strong className="text-tinta">{ROTULO_ESTADO[l.estado]}</strong>
                {' · criado em '}
                {dataHoraPtBR(l.criado_em)}
                {l.estado === 'ativo' && ` · vale até ${dataHoraPtBR(l.expira_em)}`}
              </span>
              {l.estado === 'ativo' && (
                <button
                  type="button"
                  onClick={() => cancelar(l.id)}
                  className="font-medium text-barro-texto underline underline-offset-2 hover:opacity-80"
                >
                  Cancelar link
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
