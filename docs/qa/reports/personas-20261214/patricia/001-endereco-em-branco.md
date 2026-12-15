---
id: patricia-001
severidade: P2
persona: patricia
fase: 1. Primeiro acesso
rota: /lojas
lente: Persona
status: novo
---

# Criar loja: "deixe em branco" e "obrigatório" se contradizem

## O que eu queria fazer
Criar a minha loja rápido, só com nome, bairro e cidade. A tela disse que o endereço é opcional.

## O que aconteceu
O texto do formulário diz "Onde a loja fica. Deixe em branco se não quiser informar." Ao salvar com bairro, cidade e UF preenchidos, a tela mostrou o alerta "Revise o endereço: rua, número, bairro, cidade, UF (2 letras) e CEP (8 dígitos) são obrigatórios." O endereço só é opcional se TODOS os campos ficarem vazios, e isso não está escrito.

## Passos
1. Entrar com o Google e clicar em "Criar loja".
2. Preencher "Nome da loja", Bairro, Cidade e UF. Deixar Rua, Número e CEP vazios.
3. Clicar em "Criar loja" dentro do formulário.

## Evidência
Alerta citado acima. Foto: `.claude/personas-qa/estado/personas-rodada1/patricia/fotos/3853842-form-loja.png`.

## Por que isso pesa para mim
Perco tempo e fico em dúvida se errei. No primeiro acesso, qualquer atrito pesa.

## Sugestão
Escrever "Preencha o endereço completo ou deixe tudo em branco". Marcar com asterisco o que é obrigatório quando um campo for preenchido.
