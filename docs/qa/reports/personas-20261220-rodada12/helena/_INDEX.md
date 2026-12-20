# Helena, rodada 12, fase 1 (conta, painel, usuarios, acessos_login)

| id | sev | fase | rota | título |
| --- | --- | --- | --- | --- |
| helena-r12-001 | P3 | 1 | /plataforma/acessos-login | Tentativas acima do limite de 20 por hora somem sem aviso para a operadora |
| helena-r12-002 | P3 | 1 | /plataforma/acessos-login | O filtro diz "Cadastros e pagamentos" e a coluna Origem diz "Manual" |
| helena-r12-003 | P3 | 1 | /plataforma/acessos-login | Origem e observação repetem a mesma ideia ("Tentou entrar" e "Tentou entrar sem acesso") |

## Detalhe dos P3 (sem arquivo próprio)

- r12-001: 25 e-mails diferentes tentaram entrar em 3 minutos. Só 20 viraram linha (os 4 primeiros da hora foram de outras personas). Os 8 últimos (lim17 a lim24) não deixaram rastro. A pessoa vê a mesma mensagem de sempre e a Helena não vê aviso de "N tentativas descartadas". Um dono real pode ficar invisível, e um abusador enche as 20 vagas da hora. Sugestão: contador "mais N tentativas na última hora" na tela.
- r12-002: no filtro de origem as opções são "Tentaram entrar" e "Cadastros e pagamentos", mas as linhas do segundo grupo mostram "Manual". A Helena não sabe que "Manual" cai em "Cadastros e pagamentos". Sugestão: mesmo nome nos dois lugares.
- r12-003: a célula Origem mostra "Tentou entrar" e, embaixo, "Tentou entrar sem acesso". Ocupa duas linhas sem dado novo.
