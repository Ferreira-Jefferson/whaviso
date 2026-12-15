---
id: cida-r6-001
severidade: P2
persona: cida
fase: Ligar o WhatsApp
rota: /canais
lente: Persona
status: novo
---

## O que eu queria fazer
Ligar o WhatsApp da loja. Li "toque em Conectar com a Meta" e toquei.

## O que aconteceu
A janela de Números ficou com "Conectar com a Meta" em "Carregando" e com os três botões desativados ("Prefiro o passo a passo manual", "Carregando Conectar com a Meta" e "Cancelar"). Nenhuma mensagem explicou a espera. Abriu uma janela do Facebook em outra aba. Depois de alguns segundos a tela seguiu igual. Só a tecla Escape fechou a janela. No console: "The method FB.login can no longer be called from http pages" e um erro "Cannot read properties of undefined (reading 'getElementsByTagName')".

## Passos
1. Mais, Configuração, Canais, "Números de WhatsApp".
2. "Conectar número", depois "Conectar com a Meta".
3. Esperar 5 s e rodar `ver`.

## Evidência
- Foto: `.claude/personas-qa/estado/personas/cida/fotos/9141398-meta-preso.png`
- Trecho do `ver`: `button "Prefiro o passo a passo manual" [disabled]`, `button "Carregando Conectar com a Meta" [disabled]`, `button "Cancelar" [disabled]`.

## Por que isso pesa para mim
Se a janela da Meta não abrir ou eu a fechar, fico presa numa tela que não responde e sem saber o que fazer. Eu ia achar que o sistema quebrou e chamar o suporte.

## Sugestão
Deixar "Cancelar" sempre ativo. Se a Meta não responder em poucos segundos, mostrar "Não deu para abrir a janela da Meta. Tente de novo ou use o passo a passo manual" e liberar o botão manual.

## Hipótese técnica
O estado "carregando" do botão não volta quando o login da Meta falha ou quando o pop-up é fechado. No laboratório a página roda em http, o que a Meta recusa; em produção (https) pode não ocorrer, mas o fechamento do pop-up pelo usuário continua sem tratamento visível.
