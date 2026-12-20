// Importacao sem chave de IA: o dono cola o texto (ou o CSV) com nome, preco e categoria e os itens
// entram no cardapio pelo mesmo aplicador do lote da foto. Categoria que ja existe e reaproveitada.
import { useMemo, useRef, useState } from 'react'
import { ClipboardPaste } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { ApiError } from '@/shared/api_client'
import { Banner, Button, Card, Textarea, useToast } from '@/shared/ui'
import { useCardapio } from '../../api'
import { aplicarLote, avisoItensSemPreco, itensSemPreco, novoProgresso, totalDeItens } from '../aplicarLote'
import { lerTexto } from '../texto'

const EXEMPLO = 'X-Burger; 25,90; Lanches\nCoca-Cola lata; 6,00; Bebidas\nPudim; 9,50; Sobremesas'

export function TextoColadoCard({ aoConcluir }: { aoConcluir?: () => void } = {}) {
  const cardapio = useCardapio()
  const qc = useQueryClient()
  const { mostrarToast } = useToast()
  const [texto, setTexto] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [feitos, setFeitos] = useState<number | null>(null)
  const progresso = useRef(novoProgresso())

  const lido = useMemo(() => lerTexto(texto), [texto])
  const total = totalDeItens(lido.lote)
  const semPreco = itensSemPreco(lido.lote)
  // Item sem preço não conta como pronto: a api recusa (cida-r9-005).
  const prontos = total - semPreco.length
  const ocupado = feitos !== null

  async function importar() {
    setErro(null)
    if (semPreco.length > 0) {
      setErro(avisoItensSemPreco(semPreco))
      return
    }
    const existentes = new Map((cardapio.data?.categorias ?? []).map((c) => [c.nome.trim().toLowerCase(), c.id]))
    const p = novoProgresso()
    lido.lote.categorias.forEach((c, i) => {
      const id = existentes.get(c.nome.trim().toLowerCase())
      if (id) p.categorias.set(i, id)
    })
    progresso.current = p
    setFeitos(0)
    try {
      await aplicarLote(lido.lote, p, setFeitos)
      mostrarToast(`${total} ${total === 1 ? 'item adicionado' : 'itens adicionados'} ao cardápio.`, { tom: 'sucesso' })
      setTexto('')
      aoConcluir?.()
    } catch (e) {
      setErro(
        `${e instanceof ApiError ? e.message : 'Não foi possível criar todos os itens.'} Os itens já criados ficam no cardápio. Confira antes de tentar de novo.`,
      )
    } finally {
      void qc.invalidateQueries({ queryKey: ['cardapio'] })
      setFeitos(null)
    }
  }

  return (
    <Card className="flex flex-col gap-4">
      <div>
        <h2 className="text-lg text-salvia">Colar uma lista ou CSV</h2>
        <p className="mt-1 text-sm text-tinta-2">
          Não precisa de chave de IA. Cole uma linha por item, com nome, preço e categoria separados por ponto e
          vírgula ou tab. A categoria é opcional. Planilha do Excel também serve: copie as colunas e cole aqui.
        </p>
      </div>
      {erro && <Banner tom="erro">{erro}</Banner>}
      <Textarea
        rows={6}
        value={texto}
        disabled={ocupado}
        onChange={(e) => {
          setTexto(e.target.value)
          // O alerta do envio fala do texto antigo: some assim que o texto muda (cida-r10-001).
          setErro(null)
        }}
        placeholder={EXEMPLO}
        aria-label="Lista de itens do cardápio"
      />
      {texto.trim() && (
        <div className="flex flex-col gap-2 text-sm">
          <p className="text-tinta">
            {total === 0
              ? 'Nenhum item válido ainda.'
              : prontos === 0
                ? 'Nenhum item pronto ainda.'
                : `${prontos} ${prontos === 1 ? 'item pronto' : 'itens prontos'} em ${lido.lote.categorias.length} ${lido.lote.categorias.length === 1 ? 'categoria' : 'categorias'}.`}
          </p>
          {semPreco.length > 0 && erro !== avisoItensSemPreco(semPreco) && <Banner tom="atencao">{avisoItensSemPreco(semPreco)}</Banner>}
          {lido.avisos.length > 0 && (
            <Banner tom="atencao">
              <ul className="list-disc pl-4">
                {lido.avisos.slice(0, 5).map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
              {lido.avisos.length > 5 && <p className="mt-1">E mais {lido.avisos.length - 5} linhas com problema.</p>}
              <p className="mt-1">Essas linhas ficam de fora. Corrija o texto para incluí-las.</p>
            </Banner>
          )}
        </div>
      )}
      <Button
        className="w-full sm:w-auto sm:self-end"
        disabled={total === 0 || ocupado}
        loading={ocupado}
        onClick={() => void importar()}
      >
        <ClipboardPaste strokeWidth={1.75} className="size-4" aria-hidden />
        {ocupado ? `Criando ${feitos} de ${total}` : 'Adicionar ao cardápio'}
      </Button>
    </Card>
  )
}
