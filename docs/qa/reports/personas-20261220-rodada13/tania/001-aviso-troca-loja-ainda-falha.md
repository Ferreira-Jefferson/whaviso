---
id: tania-r13-001
severidade: P3
persona: tania
fase: Entrar
rota: /caixa
lente: Persona
status: novo
---

# O aviso "Esta aba agora mostra ..." ainda falha em mais da metade das trocas

## O que eu queria fazer
Trocar de loja e ver, sob o seletor, o aviso de qual loja esta aba mostra agora, em toda troca.

## O que aconteceu
Repeti o protocolo da rodada 12 com tania-t12. Em 29 trocas válidas, o aviso apareceu em 13 (45%). Faltou na primeira troca logo depois de entrar por "/", depois de recarregar e em telas inteiras (Relatórios, Dashboard, Custos, Acerto do motoboy: 0 de 2 em cada). Em Pagamentos e Contas a pagar: 2 de 2. Piorou em relação à rodada 12 (30 de 40).

## Passos
1. Abrir o navegador como tania-t12, `ir /`, esperar 1,5 s.
2. Clicar em "Trocar de loja" e escolher a outra loja; rodar `ver` e procurar "Esta aba agora mostra".
3. Repetir após `recarregar`, após `ir /relatorios` etc.

## Evidência
- Contagem (1 = aviso): `ir /` e trocar duas vezes, 4 rodadas: 1 1 1 1 1 1 0 0. Após recarregar: 0 1 0 0. Logo após carregar, sem esperar: 0 1 1 0. Relatórios 0 0, Pagamentos 1 1, Dashboard 0 0, Contas a pagar 1 1, Custos 0 0, Acerto 0 0. Troca isolada em /caixa: 0.
- Foto sem aviso: `.claude/personas-qa/estado/personas/tania-t12/fotos/5121559-r13-sem-aviso.png`.
- O título e o seletor mudam; só o aviso some. Três `ver` seguidos após a troca, nenhum mostra o aviso (não é só atraso: o aviso dura 8 s).

## Por que isso pesa para mim
Alterno entre as duas lojas para conferir números. Sem o aviso, só o título me diz onde estou.

## Sugestão
Mostrar o aviso em toda troca feita pela pessoa.

## Hipótese técnica
`frontend/src/shared/tenant/SeletorLoja.tsx:41-48`: o efeito depende só de `trocaLoja`. Se `trocaLoja.em` vem atrasado ou o objeto não muda de referência, o aviso não dispara. Vale checar onde o provider registra a troca.
