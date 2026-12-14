---
id: patricia-002
severidade: P2
persona: patricia
fase: 2. Cardápio rápido
rota: /cardapio
lente: Persona
status: novo
---

# Importar cardápio: só aceita foto ou PDF e o erro fala de "chave de IA"

## O que eu queria fazer
Colar o texto do meu cardápio (ou mandar a foto) e ter os itens prontos para conferir.

## O que aconteceu
O botão "Importar" abre um painel que só aceita foto ou PDF. Um arquivo `.txt` é recusado com "Use uma foto (JPG, PNG ou WebP) ou um PDF." Não existe campo para colar texto. Ao enviar um PNG, a tela mostrou: "Configure a chave de IA da loja para importar cardapio" (sem acento em "cardapio"). Não há link nem caminho para configurar essa chave.

## Passos
1. Ir em Cardápio e clicar em "Importar".
2. Enviar `cardapio.txt`: recusado.
3. Enviar `cardapio.png`, clicar em "Enviar para leitura".

## Evidência
`POST /v1/cardapio-importacao` retornou 422 `{"error":{"code":"llm_nao_configurada","message":"Configure a chave de IA da loja para importar cardapio"}}`. O alerta aparece no painel. (No laboratório não há LLM, mas o texto ao dono vale em produção quando a chave falta.)

## Por que isso pesa para mim
Não sei o que é "chave de IA" nem onde configurar. Fico travada no passo 1 da migração do cardápio e digito tudo à mão.

## Sugestão
Aceitar texto colado. Trocar a mensagem por algo como "A leitura automática ainda não está ativada na sua loja. Fale com o suporte" com link, e acentuar o texto.

## Hipótese técnica
Mensagem vem da api sem acento e é repassada crua pelo front (`frontend/src/modules/cardapio/components/ImportarCardapioDialog.tsx`).
