// Criar / editar opcao de um grupo. Nome, preco (centavos) e se vem marcada por padrao.
// A disponibilidade (ligar/desligar) tem fluxo proprio na lista.
import { useEffect, useState } from 'react'
import { ApiError } from '@/shared/api_client'
import { Banner, Button, Dialog, Field, Input, MoneyInput, Select, useToast } from '@/shared/ui'
import type { GrupoSaida, OpcaoSaida } from '@/shared/contracts/_generated/cardapio'
import { useAtualizarOpcao, useCriarOpcao, useMoverOpcao } from '../api'
import { CampoCheck } from './CampoCheck'

interface Props {
  aberto: boolean
  /** Opcao em edicao; null cria uma nova. */
  opcao: OpcaoSaida | null
  /** Grupo ao qual a nova opcao pertence. */
  grupoId: string
  /** Todos os grupos: dão o nome no título e as escolhas de "Mover para". */
  grupos?: readonly GrupoSaida[]
  onFechar: () => void
}

export function OpcaoDialog({ aberto, opcao, grupoId, grupos = [], onFechar }: Props) {
  const criar = useCriarOpcao()
  const atualizar = useAtualizarOpcao()
  const mover = useMoverOpcao()
  const { mostrarToast } = useToast()
  const [nome, setNome] = useState('')
  const [preco, setPreco] = useState<number | null>(0)
  const [padrao, setPadrao] = useState(false)
  const [destinoId, setDestinoId] = useState(grupoId)
  const [erro, setErro] = useState<string | null>(null)
  const salvando = criar.isPending || atualizar.isPending || mover.isPending
  const nomeDoGrupo = grupos.find((g) => g.id === grupoId)?.nome
  // Grupo de tamanho não troca de opção (a api recusa); as outras opções aparecem para mover.
  const gruposDestino = grupos.filter((g) => g.tipo !== 'tamanho' && g.ativo)
  const podeMover = !!opcao && gruposDestino.length > 1 && grupos.find((g) => g.id === grupoId)?.tipo !== 'tamanho'

  useEffect(() => {
    if (!aberto) return
    setNome(opcao?.nome ?? '')
    setPreco(opcao?.preco_centavos ?? 0)
    setPadrao(opcao?.padrao ?? false)
    setDestinoId(grupoId)
    setErro(null)
  }, [aberto, opcao, grupoId])

  async function salvar() {
    const n = nome.trim()
    if (!n) {
      setErro('Dê um nome para a opção.')
      return
    }
    setErro(null)
    const preco_centavos = preco ?? 0
    try {
      if (opcao) {
        await atualizar.mutateAsync({ id: opcao.id, body: { nome: n, preco_centavos, padrao } })
        if (podeMover && destinoId !== grupoId) {
          await mover.mutateAsync({ id: opcao.id, grupoId: destinoId })
          // A opção passa a aparecer sob outro título: avisa para quem edita não achar que sumiu (cida-r13-001).
          const nomeDestino = grupos.find((g) => g.id === destinoId)?.nome ?? 'outro grupo'
          mostrarToast(`${n} agora está no grupo ${nomeDestino}.`, { tom: 'sucesso' })
        }
      }
      else await criar.mutateAsync({ grupoId, body: { nome: n, preco_centavos, padrao } })
      onFechar()
    } catch (e) {
      setErro(e instanceof ApiError ? e.message : 'Não foi possível salvar a opção.')
    }
  }

  return (
    <Dialog
      aberto={aberto}
      onFechar={onFechar}
      titulo={`${opcao ? 'Editar opção' : 'Nova opção'}${nomeDoGrupo ? ` em ${nomeDoGrupo}` : ''}`}
      acoes={
        <>
          <Button className="w-full" loading={salvando} onClick={() => void salvar()}>
            Salvar
          </Button>
          <Button variante="secondary" className="w-full" disabled={salvando} onClick={onFechar}>
            Cancelar
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {erro && <Banner tom="erro">{erro}</Banner>}
        <Field
          label="Nome"
          dica="A opção é uma escolha dentro do grupo, como Ovo frito em Adicionais. Ela não aparece sozinha no cardápio. Não cadastre o mesmo adicional de novo como item."
        >
          <Input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Borda recheada" maxLength={80} autoFocus />
        </Field>
        <Field label="Preço" dica="O preço da opção soma ao preço do item. Ex.: item R$ 20,00 e opção R$ 5,00 fica R$ 25,00. Deixe R$ 0,00 se não cobra a mais.">
          <MoneyInput value={preco} onChange={setPreco} avisarValorAlto />
        </Field>
        <p className="-mt-2 text-xs text-tinta-2">O preço da opção soma ao preço do item. Deixe R$ 0,00 se não cobra a mais.</p>
        {podeMover && (
          <Field label="Grupo" dica="Entrou no grupo errado? Escolha outro grupo e toque em Salvar. A opção sai deste grupo e vai para o escolhido.">
            <Select
              ariaLabel="Grupo da opção"
              value={destinoId}
              onChange={setDestinoId}
              options={gruposDestino.map((g) => ({ value: g.id, label: g.nome }))}
            />
          </Field>
        )}
        <CampoCheck checked={padrao} onChange={setPadrao} titulo="Vem marcada por padrão" />
      </div>
    </Dialog>
  )
}
