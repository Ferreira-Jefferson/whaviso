// Traz os funcionários de outra loja da mesma conta: nome, cargo, telefone e observações.
// Fica de fora: a escala (ninguém trabalha nas duas lojas no mesmo horário), o motoboy (tem identidade
// da conta e entra por /motoboys-conta) e o login (acesso ao painel é dado em Equipe, loja a loja).
// O telefone passa cifrado de uma linha para a outra, sem ser aberto aqui.
import type { EscopoLoja, TrazerDeLojaSaida } from '@whaviso/shared/contracts'
import { comTransacao, type Pool } from '@whaviso/shared/db'
import { nomeComparavel, prepararTrazerDeLoja } from '../../shared/tenant'
import { listarCargos, listarPessoasParaTrazer } from './repo'
import { inserirCargo, inserirPessoa, registrarEvento } from './repo_escrita'
import type { Ator } from './service'

const chaveDaPessoa = (nome: string, cargo: string): string => `${nomeComparavel(nome)}|${nomeComparavel(cargo)}`

export async function trazerPessoasDeLoja(
  pool: Pool,
  escopo: EscopoLoja,
  a: Ator,
  origem: string,
): Promise<TrazerDeLojaSaida> {
  return comTransacao(pool, async (tx) => {
    await prepararTrazerDeLoja(tx, escopo, origem, a.lojaId, 'pessoas:ver')
    const daOrigem = (await listarPessoasParaTrazer(tx, origem)).filter((p) => p.ativo)
    // Arquivada aqui também conta como "já existe": trazer não desfaz uma decisão desta loja.
    const daqui = await listarPessoasParaTrazer(tx, a.lojaId)
    const vistas = new Set(daqui.map((p) => chaveDaPessoa(p.nome, p.cargo_nome)))
    const cargos = new Map(
      (await listarCargos(tx, a.lojaId)).filter((c) => c.ativo).map((c) => [nomeComparavel(c.nome), c.id]),
    )
    let copiados = 0
    for (const p of daOrigem) {
      const chave = chaveDaPessoa(p.nome, p.cargo_nome)
      if (vistas.has(chave)) continue
      vistas.add(chave)
      let cargoId = cargos.get(nomeComparavel(p.cargo_nome))
      if (!cargoId) {
        cargoId = (await inserirCargo(tx, a.lojaId, p.cargo_nome))!.id
        cargos.set(nomeComparavel(p.cargo_nome), cargoId)
      }
      const nova = await inserirPessoa(tx, a.lojaId, {
        nome: p.nome,
        cargoId,
        cifrado: p.telefone_cifrado,
        observacoes: p.observacoes,
      })
      await registrarEvento(tx, {
        lojaId: a.lojaId,
        tipo: 'pessoa.criada',
        entidade: 'pessoa',
        entidadeId: nova!.id,
        detalhes: { user_id: a.userId, origem_loja_id: origem },
      })
      copiados++
    }
    return { copiados, ignorados: daOrigem.length - copiados }
  })
}
