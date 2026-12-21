// A regra de conteudo estavel do Conhecimento mora em @whaviso/shared/conhecimento (uma copia so, a
// mesma da api). Aqui ficam os nomes que o kernel de rag ja usa.
export {
  podeCachear,
  validarConteudoConservador as validarConteudoConhecimento,
  validarDocumento as validarConteudoAprovado,
  type ResultadoValidacao,
} from '@whaviso/shared/conhecimento'
