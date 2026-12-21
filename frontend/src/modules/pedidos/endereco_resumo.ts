const semAcento = (t: string): string => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase()

/**
 * Resumo do endereço no cartão do quadro ("rua, número · bairro"). Quando o logradouro já termina
 * com o bairro (dado do geocodificador, ex.: "Rua X 100, Limão · Limão"), não repete o bairro.
 */
export function resumoEnderecoSemRepetir(resumo: string): string {
  const i = resumo.lastIndexOf(' · ')
  if (i < 0) return resumo
  const rua = resumo.slice(0, i).trim()
  const bairro = resumo.slice(i + 3).trim()
  if (!bairro) return rua
  const ruaNorm = semAcento(rua)
  const bairroNorm = semAcento(bairro)
  const repete = ruaNorm === bairroNorm || ruaNorm.endsWith(`, ${bairroNorm}`) || ruaNorm.endsWith(` - ${bairroNorm}`)
  return repete ? rua : resumo
}
