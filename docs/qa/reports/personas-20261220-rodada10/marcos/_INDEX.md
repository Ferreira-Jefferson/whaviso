# Marcos, rodada 10, fase 1

| id | sev | fase | rota | título |
| --- | --- | --- | --- | --- |
| marcos-r10-001 | P3 | 1 equipe | /plataforma | Sem permissão de /plataforma ainda manda o gerente pedir ao dono ou ao gerente (reabre marcos-r9-002) |
| marcos-r10-002 | P2 | 1 equipe | /fiscal, aba Emissor | Diz "Cadastre os dados ao lado", mas o gerente não vê formulário nem aviso de que só o dono cadastra |

## P3 (sem arquivo próprio)

- Primeiros passos: o título "Etapa opcional: Motoboy (opcional) (pendente)" repete "opcional" duas vezes.
- Horários, Exceções: "Desativar exceção" apaga o feriado na hora, sem confirmação (as zonas pedem confirmação).
- Pagamentos, Recebimento: o gerente liga "Aceitar cartão" e muda o modo do Pix e salva (a api permite dono e gerente). A taxa do cartão é do Whaviso na conta do dono. Confirmar se é decisão de produto; a Chave Pix, ao lado, diz "Só o dono troca".
- Acessos: "Quem tem acesso" segue sem mostrar o dono (observação da r9 mantida).
- Zona: o campo de dinheiro tem a linha "Vale R$ 1.100,00" que salva de digitar "1100" achando centavos. A linha ajuda, mas o dono apressado pode errar (preencher "11" por script deu R$ 1.011,00).
