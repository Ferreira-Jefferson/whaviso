---
id: helena-r10-001
severidade: P2
persona: helena
fase: Usuários e acessos
rota: /plataforma/usuarios
lente: Persona
status: novo
---

# A aba "Equipe Whaviso" diz "peça ao dono da loja" para quem é da equipe do console

## O que eu queria fazer
Entrei como Sofia (suporte) e abri a aba "Equipe Whaviso" para ver quem opera a plataforma. Quero entender, se não posso, a quem pedir.

## O que aconteceu
A aba aparece para todos os papéis. Para suporte, financeiro, operador e convidado, ela abre o aviso "Sem permissão: Seu cargo não dá acesso a esta área. Se você precisa dela, peça ao dono da loja." O texto sobre o dono da loja não faz sentido para quem trabalha no console: quem libera é um administrador da operadora. É o mesmo erro de texto que a rodada 9 corrigiu em Logins (helena-r9-002, a tela já diz "Peça a um administrador da operadora").

## Passos
1. Entrar como suporte@whaviso.lab (ou convidado@, financeiro@, operador@).
2. Abrir Usuários, depois a aba "Equipe Whaviso".

## Evidência
Foto: .claude/personas-qa/estado/personas/h-suporte/fotos/6290626-r10-equipe-suporte.png
Trecho do `ver`:
```
- tabpanel "Equipe Whaviso":
  - paragraph: Quem opera o console da plataforma. A gestão é restrita a administradores.
  - alert:
    - heading "Sem permissão" [level=3]
    - paragraph: Seu cargo não dá acesso a esta área. Se você precisa dela, peça ao dono da loja.
```
Nenhum erro HTTP cru na tela.

## Por que isso pesa para mim
Quem é da equipe do suporte lê que deve pedir a um dono de restaurante. Isso confunde e gera chamado errado. O texto também chama de "área" o que é uma aba que ele vê no menu.

## Sugestão
Usar nesta aba a mesma mensagem de Logins: "O seu cargo no console não permite ver a equipe. Peça a um administrador da operadora." Ou esconder a aba de quem não é administrador.

## Hipótese técnica
O componente de Sem permissão genérico (texto de loja) é usado na aba. Procurar o aviso "peça ao dono da loja" no front e trocar nas telas do console.
