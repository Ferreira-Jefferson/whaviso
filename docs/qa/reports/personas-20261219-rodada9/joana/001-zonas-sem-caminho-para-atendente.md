---
id: joana-r9-001
severidade: P2
persona: joana
fase: 1 (zonas)
rota: /lojas
lente: Persona
status: novo
---

# Atendente continua sem caminho para ver zonas e taxas (reabre joana-r8v-24)

1. **O que eu queria fazer**: ver quais bairros a loja atende e quanto é a taxa, para responder o cliente que liga.
2. **O que aconteceu**: em Lojas o cartão da Marmitaria da Cida não tem botão nem link. Não há aba, tela ou rota de zonas para mim. /zonas, /area-de-entrega, /lojas/zonas e /lojas/<id> dão 404. A frase da tela promete "área de entrega de cada loja", mas não mostra.
3. **Passos**: entrar como Joana (celular) > Mais > Configuração > Lojas > tocar no cartão (nada acontece) > tentar as rotas acima (404).
4. **Evidência**: .claude/personas-qa/estado/personas/joana/fotos/6780077-j-loja.png. O `ver` de /lojas só mostra heading, "Aberta agora", endereço e "Nenhum número de WhatsApp".
5. **Por que pesa**: a taxa por bairro é o que a atendente informa ao telefone. Sem tela, ela pergunta à Dona Cida.
6. **Sugestão**: cartão da loja com botão "Ver zonas e taxas" (só leitura) para quem tem zonas_entrega:ver.
7. **Hipótese técnica**: a correção da leva 11 (6de83188) tornou a aba Entrega somente leitura, mas ela só abre pelo FormularioLoja. O botão que abre o formulário exige `lojas:gerir` (frontend/src/modules/lojas/components/CardLoja.tsx:68-71), que a atendente não tem.
