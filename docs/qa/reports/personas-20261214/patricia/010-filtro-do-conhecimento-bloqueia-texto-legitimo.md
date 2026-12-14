---
id: patricia-010
severidade: P2
persona: patricia
fase: 5. Atendente automático
rota: /llm
lente: Produto
status: novo
---

# O Conhecimento recusa textos normais de confeitaria

## O que eu queria fazer
Ensinar o atendente o prazo da encomenda e a regra do sinal.

## O que aconteceu
O filtro bloqueou o título com a palavra "hoje" e o texto com "sinal de 50% no Pix", tratado como dado de Pix. A mensagem 422 `conteudo_nao_estavel` não explica o que mudar. Reescrevi até passar. "Testar chave" deu 500 "Erro interno", e o texto fala em "chave do provedor/OpenRouter", jargão que uma confeiteira não entende. As abas "Perguntas de teste" e "Fluxo" ficaram vazias.

## Por que isso pesa para mim
Não sei por que o texto foi recusado e perco o tempo tentando adivinhar.

## Sugestão
Dizer qual trecho foi recusado e por quê. Permitir valores e porcentagens. Trocar o jargão por "conectar a inteligência artificial".
