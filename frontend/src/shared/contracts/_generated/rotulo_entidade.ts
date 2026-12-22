// GERADO POR scripts/gen_contracts a partir de backend/packages/shared/src/contracts/rotulo_entidade.ts.
// NAO EDITAR A MAO: rode `npm run gen:contracts` no backend.

// Rotulo unico de loja e de conta nos seletores e listas do console. Nome sozinho se repete entre
// contas, entao o rotulo leva o codigo: o codigo publico da loja, e o codigo curto da conta (os 8
// primeiros caracteres do id; a conta nao tem codigo publico). A api monta e devolve `rotulo`: o
// front so mostra. Importa so irmaos (o codegen copia este arquivo para o front).

/** "Nome (codigo X)": o codigo publico da loja diferencia lojas de mesmo nome. */
export function rotuloLoja(l: { nome: string; codigo_publico: string }): string {
  return `${l.nome} (código ${l.codigo_publico})`
}

/** Codigo curto da conta: os 8 primeiros caracteres do id. */
export function codigoDaConta(id: string): string {
  return id.slice(0, 8)
}

/** "Nome (codigo xxxxxxxx)": o codigo curto diferencia contas de mesmo nome. */
export function rotuloConta(c: { nome: string; id: string }): string {
  return `${c.nome} (código ${codigoDaConta(c.id)})`
}
