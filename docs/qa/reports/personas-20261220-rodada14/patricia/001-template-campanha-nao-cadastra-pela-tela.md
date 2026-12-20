---
id: patricia-r14-001
severidade: P1
persona: patricia
fase: promocoes
rota: /plataforma/templates
lente: Produto
status: novo
---

# O formulário Templates da operadora não cadastra (patricia-r8v-08 reaberto)

## O que eu queria fazer

Eu queria uma campanha "Volta 30 dias". A loja só escolhe template que a operadora cadastrou. Então entrei como operadora e cadastrei o template pela tela de Templates.

## O que aconteceu

Na tela `/plataforma/templates`, o formulário "Cadastrar template aprovado" mostra o alerta "Não deu para cadastrar o template agora. Tente de novo em alguns minutos." Isso se repetiu em 4 tentativas, com chaves diferentes e o botão "Cadastrar template". Nenhum template entrou na lista. O `ver` não listou erro HTTP nem erro de console. O mesmo corpo, enviado pela `sonda-api` (`POST /plataforma-templates`), voltou 201 e o template apareceu na lista e na tela da loja.

## Passos

1. Entrar como operadora@whaviso.lab e abrir `/plataforma/templates`.
2. Preencher Chave `camp.form_quatro`, Nome na Meta `form_quatro` e Texto aprovado "Ola tudo bem". Variáveis vazio, situação "Aprovado".
3. Clicar em "Cadastrar template".

## Evidência

Foto: `.claude/personas-qa/estado/personas/operadora-r14/fotos/9970041-depois.png` (alerta vermelho, lista sem o template novo).
Trecho do `ver`: `alert: Não deu para cadastrar o template agora. Tente de novo em alguns minutos.`

## Por que isso pesa para mim

Sem template aprovado a minha loja não faz campanha de "clientes que sumiram". O texto manda esperar "alguns minutos", mas nada muda se eu esperar. A operadora fica sem caminho pela tela.

## Sugestão

Fazer o formulário gravar. Se o servidor recusar, mostrar o motivo real (por exemplo "Nome da Meta: minúsculas, números e _").

## Hipótese técnica

A tela não mostra a causa e o `ver` não registra requisição falha. A chamada passa por `useCadastrarTemplate` em `frontend/src/modules/plataforma_templates/api.ts:31`, que valida a resposta com `PlataformaTemplateDTO`. Vale checar se a falha é na leitura da resposta ou antes do envio. Pela api o cadastro funciona.
