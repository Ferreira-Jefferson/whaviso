// Loja desativada pelo dono ou suspensa pela plataforma não recebe pedido novo, por nenhum caminho da
// api. O que já está aberto (pedido, comanda) continua podendo ser tocado e concluído.
import { consultarUm, sql, type Executor } from '@whaviso/shared/db'
import { conflito } from './http_errors'

export async function exigirLojaNoAr(exec: Executor, lojaId: string): Promise<void> {
  const loja = await consultarUm<{ fora_do_ar: boolean }>(
    exec,
    sql`select (not ativo or suspensa) as fora_do_ar from public.lojas where id = ${lojaId}`,
  )
  if (loja?.fora_do_ar) {
    throw conflito('loja_desativada', 'A loja está desativada ou suspensa e não recebe pedidos novos')
  }
}
