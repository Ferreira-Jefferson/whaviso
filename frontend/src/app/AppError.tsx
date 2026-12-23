import { useRouteError } from 'react-router'
import { Button, LinkTexto } from '@/shared/ui'

function isChunkError(error: unknown): boolean {
  if (!(error instanceof Error)) return false
  const msg = error.message
  return (
    msg.includes('Failed to fetch dynamically imported module') ||
    msg.includes('Importing a module script failed') ||
    msg.includes('Unable to preload CSS for')
  )
}

export function AppError() {
  const error = useRouteError()

  if (isChunkError(error)) {
    window.location.replace('/')
    return null
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-5 px-4 text-center">
      <h1 className="font-display text-3xl text-salvia">
        Algo saiu do lugar por aqui
      </h1>
      <p className="max-w-sm text-tinta-2">
        Tivemos um contratempo ao montar esta tela. Recarregar costuma resolver.
      </p>
      <Button type="button" className="px-6" onClick={() => window.location.reload()}>
        Recarregar a página
      </Button>
      <LinkTexto href="/" className="text-sm">
        Voltar ao início
      </LinkTexto>
    </div>
  )
}
