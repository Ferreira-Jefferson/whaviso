// Aceite do convite (/convite/:token). Sem sessão: guarda o token e leva para /entrar (o login volta
// aqui). Com sessão: aceita e abre o app já com as lojas liberadas.
import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { ApiError } from '@/shared/api_client'
import { useSessao } from '@/shared/auth'
import { salvarLoja } from '@/shared/tenant'
import { Banner, Button, Spinner } from '@/shared/ui'
import { useAceitarConvite } from '../api'
import { guardarConvitePendente, limparConvitePendente } from '@/shared/convite'

const MENSAGENS: Record<string, string> = {
  convite_invalido: 'Este convite não existe. Peça um novo link a quem convidou.',
  convite_revogado: 'Este convite foi cancelado. Peça um novo link a quem convidou.',
  convite_expirado: 'Este convite expirou. Peça um novo link a quem convidou.',
  convite_ja_aceito: 'Este convite já foi usado. Peça um novo ao dono.',
  convite_de_outro_email: 'Este convite é para outro e-mail. Saia e entre com o e-mail que recebeu o convite.',
  membro_de_outra_conta: 'Este e-mail já faz parte de outra conta.',
  ja_membro: 'Você já tem acesso a esta loja.',
}

export default function AceitarConvite() {
  const { token = '' } = useParams()
  const { status, userId, signOut } = useSessao()
  const aceitar = useAceitarConvite()
  const navegar = useNavigate()
  const disparou = useRef(false)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    if (status !== 'logado' || disparou.current || !token) return
    disparou.current = true
    // mutateAsync (e não as opções do mutate): o retorno chega mesmo se o React remontar a tela.
    aceitar.mutateAsync(token).then(
      (r) => {
        limparConvitePendente()
        // A loja do convite já nasce ativa; sem isso o app abriria numa loja qualquer.
        if (userId && r.loja_id) salvarLoja(userId, r.loja_id)
        // Recarrega o app: lojas, escopo e cache nascem de novo com o acesso novo.
        window.location.replace('/')
      },
      (e: unknown) => {
        limparConvitePendente()
        const codigo = e instanceof ApiError ? e.code : ''
        // Já tem o acesso (convite de outra loja da mesma pessoa, por exemplo): vai ao painel.
        if (codigo === 'ja_membro') {
          window.location.replace('/')
          return
        }
        setErro(MENSAGENS[codigo] ?? 'Não foi possível aceitar o convite.')
      },
    )
  }, [status, token, userId, aceitar])

  if (status === 'carregando') return <Tela><Spinner className="size-6" /></Tela>
  if (status === 'deslogado') {
    if (token) guardarConvitePendente(token)
    return <Navigate to="/entrar" replace />
  }

  return (
    <Tela>
      {erro ? (
        <div className="flex max-w-md flex-col gap-4">
          <Banner tom="erro">{erro}</Banner>
          <div className="flex gap-2">
            <Button variante="secondary" onClick={() => void signOut().then(() => navegar('/entrar'))}>
              Sair e trocar de e-mail
            </Button>
            <Button variante="primary" onClick={() => navegar('/')}>
              Ir para o painel
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3 text-salvia">
          <Spinner className="size-6" />
          <p className="text-sm text-tinta-2">Entrando na equipe...</p>
        </div>
      )}
    </Tela>
  )
}

function Tela({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-dvh items-center justify-center px-4">{children}</div>
}
