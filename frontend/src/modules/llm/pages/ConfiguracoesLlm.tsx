// /llm: chave do atendente (BYO key do provedor) e consumo. A chave e write-only: a tela so mostra
// metadado e nunca a exibe de volta. Rota 'llm' (grupo config).
import { useState, type ReactNode } from 'react'
import { Gauge, KeyRound } from 'lucide-react'
import { ErrorState, PageHeader, Skeleton, Tabs, type TabItem } from '@/shared/ui'
import { useCredencial, usePodeNaLojaAtiva, useUso } from '../api'
import { CartaoCredencial } from '../components/CartaoCredencial'
import { FormularioChave } from '../components/FormularioChave'
import { PainelUso } from '../components/PainelUso'

type Aba = 'chave' | 'uso'

function Esqueleto() {
  return (
    <div aria-busy="true" aria-label="Carregando" className="flex flex-col gap-3 rounded-card border border-linha bg-cartao p-4">
      <Skeleton className="h-6 w-1/3" />
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-11 w-full" />
    </div>
  )
}

export default function ConfiguracoesLlm() {
  const [aba, setAba] = useState<Aba>('chave')
  const credencial = useCredencial()
  const uso = useUso()
  // Cadastrar ou trocar a chave é só do dono (a api devolve 403 para a gerente): a tela nem oferece o formulário.
  const podeConfigurar = usePodeNaLojaAtiva('ia:configurar')

  const itens: TabItem[] = [
    {
      id: 'chave',
      rotulo: 'Chave',
      conteudo: (
        <section className="flex flex-col gap-4">
          <SecaoTitulo
            icone={<KeyRound className="size-5" strokeWidth={1.75} aria-hidden />}
            titulo="Senha de acesso ao serviço de IA"
            descricao="O atendente responde seus clientes usando um serviço de inteligência artificial. Você cria uma conta nesse serviço, copia a senha de acesso (chamada de chave) e cola aqui. O gasto aparece na sua conta nele."
          />
          {credencial.isPending && <Esqueleto />}
          {credencial.isError && <ErrorState aoTentarDeNovo={() => void credencial.refetch()} />}
          {credencial.isSuccess && (
            <>
              <CartaoCredencial estado={credencial.data} podeAlterar={podeConfigurar !== false} />
              {podeConfigurar === false && (
                <div className="flex flex-col gap-1 rounded-card border border-linha bg-cartao p-4 sm:p-5">
                  <h3 className="font-display text-base font-semibold text-tinta">Só o dono troca a senha de acesso</h3>
                  <p className="text-sm text-tinta-2">
                    A senha de acesso gera gasto na conta do dono. Só o dono da conta cadastra ou troca a senha, e liga
                    ou pausa o atendente. Se algo precisa mudar, peça ao dono.
                  </p>
                </div>
              )}
              {podeConfigurar === true && (
                <>
                  <h3 className="font-display text-base font-semibold text-tinta">
                    {credencial.data.criado_em ? 'Trocar a senha de acesso' : 'Cadastrar a senha de acesso'}
                  </h3>
                  <FormularioChave configurada={Boolean(credencial.data.criado_em)} provedorAtual={credencial.data.provedor} />
                </>
              )}
            </>
          )}
        </section>
      ),
    },
    {
      id: 'uso',
      rotulo: 'Consumo',
      conteudo: (
        <section className="flex flex-col gap-4">
          <SecaoTitulo
            icone={<Gauge className="size-5" strokeWidth={1.75} aria-hidden />}
            titulo="Consumo do mês"
            descricao="Quanto o atendente gastou no mês, por dia."
          />
          {uso.isPending && <Esqueleto />}
          {uso.isError && <ErrorState aoTentarDeNovo={() => void uso.refetch()} />}
          {uso.isSuccess && <PainelUso uso={uso.data} />}
        </section>
      ),
    },
  ]

  return (
    <div>
      <PageHeader titulo="Atendente" descricao="Ligue o serviço de IA que responde seus clientes e acompanhe o gasto." />
      <Tabs itens={itens} ativa={aba} aoMudar={(id) => setAba(id as Aba)} ariaLabel="Seções da chave do atendente" />
    </div>
  )
}

function SecaoTitulo({ icone, titulo, descricao }: { icone: ReactNode; titulo: string; descricao: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 flex size-9 flex-none items-center justify-center rounded-full bg-salvia-claro text-salvia">
        {icone}
      </span>
      <div className="min-w-0">
        <h2 className="font-display text-lg font-semibold text-tinta">{titulo}</h2>
        <p className="mt-0.5 text-sm text-tinta-2">{descricao}</p>
      </div>
    </div>
  )
}
