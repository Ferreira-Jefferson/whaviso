# equipe

Tela "Acessos" (`/equipe`): o dono convida gerente ou atendente por e-mail e escolhe as lojas.

- Convidar: um convite por loja, todos com o mesmo e-mail (`POST /v1/conta/convites`). O link aparece uma vez, para copiar.
- Convites pendentes: lista e cancela (`POST /v1/conta/convites/:id/revogar`).
- Quem tem acesso: lista com e-mail e tira o acesso (`PATCH /v1/conta/membros/:id`, `ativo=false`).
- Aceite: rota pública `/convite/:token` (`AceitarConvite`). Sem sessão, guarda o token em `shared/convite` e vai para `/entrar`. O `RedirectSeLogado` devolve ao aceite depois do login.
- O aceite exige o e-mail do convite. A gerente só vê as lojas liberadas; a api devolve 404/403 no resto.
- Limitação: a api não envia e-mail do convite. Quem convida manda o link.
