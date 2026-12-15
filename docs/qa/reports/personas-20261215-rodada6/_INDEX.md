# Rodada 6 das personas: 0 P0, 0 P1, 4 P2 e 21 P3

As 3 personas (Cida, Kenji e Patrícia) fizeram o ciclo inteiro pela tela, no laboratório local.
Nenhum achado P0 ou P1. O isolamento entre contas e entre lojas da mesma conta está limpo: todo acesso cruzado deu 404.

## P2 (4)

| Id | Achado | Visto por |
| --- | --- | --- |
| cida-r6-001 / patricia-r6-002 | "Conectar com a Meta" fica em "Carregando", com o Cancelar desativado. Só o Esc fecha. No laboratório a causa é o http; em produção o botão também trava se a pessoa fechar o pop-up. | Cida, Patrícia (e Kenji como P3) |
| kenji-r6-001 | Grupo obrigatório sem opção faz o item sumir do "Novo pedido". O Salão culpa "dia ou horário". A tela de cardápio salva sem avisar. | Kenji |
| kenji-r6-002 | A chave Pix é por loja, mas a tela não diz isso nem traz o nome da loja. Na segunda loja aparece só "Sem chave". | Kenji |
| patricia-r6-001 | O "esperado" do Caixa não se atualiza quando uma comanda do salão fecha em outra aba. Com pedido, atualiza ao vivo. | Patrícia |

## P3

Os P3 estão nos índices de cada persona: [cida](cida/_INDEX.md), [kenji](kenji/_INDEX.md) e [patricia](patricia/_INDEX.md).
Os que pedem decisão do dono do produto:

- "Mover" só leva o pedido à etapa seguinte. Falta voltar uma etapa (Cida).
- O código do pedido repete entre lojas da mesma conta (261215-001 nas duas lojas do Kenji).
- O motoboy não tem uma saída única com pedidos de duas lojas: são duas corridas. O acerto soma certo.

Outros que aparecem com peso:

- O preço digitado "1800" vira R$ 61.800,00. A tela avisa, mas deixa salvar (Cida). O campo de dinheiro com valor já preenchido gruda o que se digita (Patrícia).
- Pedido de bairro fora da área entra com taxa R$ 0,00 e o motoboy ganha R$ 0,00 (Cida).
- Conta fixa: "Parar de repetir" age sem confirmação, e a tela não diz quando a próxima conta aparece (Patrícia).
- Cardápio, Pagamentos, Relatórios, Dashboard e Motoboys não trazem o nome da loja no título (Kenji).
- Os primeiros passos não falam do Pix (Cida).

## Conferência da rodada 5

| Persona | Corrigidos | Parciais | Continuam |
| --- | --- | --- | --- |
| Cida | 15 | 2 | 4 |
| Kenji | 16 | 2 | 1 |
| Patrícia | 10 | 0 | 3 |

Os 3 P1 e os 6 P2 da rodada 5 estão corrigidos na tela.

## Limites do laboratório

- O botão "Continuar com Google" não responde por clique de texto. O Kenji entrou com `css=div.z-10.absolute`; a Patrícia não conseguiu entrar com o segundo perfil.
- O WhatsApp (Meta) e o iFood não dão retorno real: não há https nem homologação.
- Não testado: celular a fundo, importar bairros, importar cardápio por foto, tela de rotas e fluxo real de Pix.
