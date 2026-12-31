# Histórico de Alterações — SorteioSeguro

**Data:** 28/12/2026  
**Escopo:** Correção de erro `403` no fluxo de convite, restrição de permissões de convite ao administrador e implementação do fluxo de solicitação/aprovação de entrada com notificações.

---

## Visão Geral

Foram realizadas **3 rodadas de alterações** no backend (Node.js/Express/SQLite) e no frontend (React/TypeScript/Vite/Tailwind):

1. **Correção do fluxo de convite e erro `403` após login**
2. **Restrição de acesso ao link e ao envio de convites apenas para o Admin**
3. **Fluxo de solicitação e aprovação de entrada (`JoinRequest`) com menu de notificações**

> A proteção de `GET /api/groups/:id` permaneceu intacta em todas as etapas: apenas membros autenticados do grupo têm acesso (não membros recebem `403 Forbidden`).

---

## 1. Correção do Fluxo de Convite e Erro `403` Pós-Login

### Problema
Após realizar login vindo de um link de convite, o frontend podia redirecionar diretamente para `/grupos/:id` (ex.: em grupos já sorteados), disparando `GET /api/groups/:id` para um usuário ainda não membro e retornando `403 {"error":"Você não tem permissão para acessar este grupo."}`.

### Alterações realizadas

#### Backend
- **[server/src/routes/groups.ts](file:///home/qualquer/%C3%81rea%20de%20trabalho/Amigo-Secreto/server/src/routes/groups.ts)**
  - Rota `GET /api/groups/invite/:inviteToken` (declarada antes de `requireAuth` e de `GET /:id`) foi restringida para retornar apenas os dados básicos do grupo, sem listar membros nem resultados do sorteio (`name`, `description`, `suggestedValue`, `drawDate`, `isDrawn`).
  - *(Posteriormente estendida na etapa 3 com `isMember`, `userRequestStatus` e `groupId` apenas quando `isMember === true`.)*

#### Frontend
- **[client/src/pages/AuthPage.tsx](file:///home/qualquer/%C3%81rea%20de%20trabalho/Amigo-Secreto/client/src/pages/AuthPage.tsx)**
  - Passou a preservar e priorizar o parâmetro `inviteToken` (além de `redirect`) na query string, inclusive ao alternar entre `/login` e `/register`.
  - Quando há `inviteToken`, após login ou cadastro bem-sucedido o usuário é redirecionado de volta para `/convite/:token` em vez de ir diretamente para `/grupos/:id`.
  - Textos explicativos do fluxo de convite foram atualizados.
- **[client/src/pages/InvitePage.tsx](file:///home/qualquer/%C3%81rea%20de%20trabalho/Amigo-Secreto/client/src/pages/InvitePage.tsx)**
  - Removido o fluxo automático (`?autojoin=1`) e o link para `/login?redirect=/grupos/:id` em grupos já sorteados.
  - Links para `/login` e `/register` passaram a preservar `inviteToken` e `redirect=/convite/:token`.
  - Passou a consumir `GET /api/groups/invite/:token` e exigir ação explícita do usuário antes de tentar entrar no grupo *(na etapa 3, o botão foi evoluído para solicitar entrada mediante aprovação)*.
- **[client/src/types.ts](file:///home/qualquer/%C3%81rea%20de%20trabalho/Amigo-Secreto/client/src/types.ts)**
  - Interface `InvitePreview` alinhada ao payload reduzido retornado pelo backend.

---

## 2. Restrição de Convites Apenas ao Administrador

### Objetivo
Impedir que participantes comuns visualizem/copiem o link de convite ou enviem convites por e-mail. Apenas o criador/admin do grupo (`group.adminId === req.user.id`) possui essa permissão.

### Alterações realizadas

#### Backend
- **[server/src/routes/groups.ts](file:///home/qualquer/%C3%81rea%20de%20trabalho/Amigo-Secreto/server/src/routes/groups.ts)**
  - **`GET /api/groups/:id`**: o campo `inviteToken` só é incluído na resposta JSON quando `group.adminId === req.user.id`; para participantes comuns é omitido.
  - **`GET /api/groups` (`formatGroupSummary`)**: o mesmo critério foi aplicado na listagem de grupos para evitar vazamento do `inviteToken` em `memberGroups`.
  - **`POST /api/groups/:id/invite-email`**: valida estritamente `group.adminId === req.user.id`; caso contrário retorna `403 Forbidden` com a mensagem:
    > `"Apenas o administrador do grupo pode enviar convites."`
  - *(Não existe rota de regeneração de link de convite no projeto.)*

#### Frontend
- **[client/src/types.ts](file:///home/qualquer/%C3%81rea%20de%20trabalho/Amigo-Secreto/client/src/types.ts)**
  - Campo `inviteToken` em `GroupSummary` alterado para opcional (`inviteToken?: string`).
- **[client/src/pages/GroupDetailPage.tsx](file:///home/qualquer/%C3%81rea%20de%20trabalho/Amigo-Secreto/client/src/pages/GroupDetailPage.tsx)**
  - Verificação explícita `const isGroupAdmin = Boolean(user && group.adminId === user.id)`.
  - Seção de copiar link compartilhável, compartilhamento no WhatsApp e formulário de convite por e-mail só é renderizada quando `isGroupAdmin && inviteUrl`.
  - Função `handleCopyInvite` protegida para executar apenas quando `user && group.adminId === user.id && group.inviteToken`.
  - Para participantes comuns em grupos ainda não sorteados, exibe apenas um aviso de **Convites restritos**.

---

## 3. Fluxo de Solicitação e Aprovação de Entrada (`JoinRequest`)

### Objetivo
Substituir a entrada direta pelo link de convite por um fluxo de aprovação do administrador, com central de notificações no cabeçalho.

### Alterações realizadas

#### Banco de Dados
- **[server/src/db.ts](file:///home/qualquer/%C3%81rea%20de%20trabalho/Amigo-Secreto/server/src/db.ts)**
  - Criada a tabela `join_requests`:
    ```sql
    CREATE TABLE IF NOT EXISTS join_requests (
      id TEXT PRIMARY KEY,
      groupId TEXT NOT NULL,
      userId TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
      requestedAt TEXT NOT NULL DEFAULT (datetime('now')),
      respondedAt TEXT,
      UNIQUE (groupId, userId),
      FOREIGN KEY (groupId) REFERENCES groups(id) ON DELETE CASCADE,
      FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
    );
    ```
  - Adicionados os índices `idx_join_requests_group_status (groupId, status)` e `idx_join_requests_userId (userId)`.

#### Autenticação Opcional
- **[server/src/middleware/auth.ts](file:///home/qualquer/%C3%81rea%20de%20trabalho/Amigo-Secreto/server/src/middleware/auth.ts)**
  - Criado o middleware `optionalAuth`: popula `req.user` quando um JWT válido é enviado no header `Authorization`, mas permite acesso público sem erro `401` quando ausente ou inválido.

#### Backend — Endpoints
- **[server/src/routes/groups.ts](file:///home/qualquer/%C3%81rea%20de%20trabalho/Amigo-Secreto/server/src/routes/groups.ts)**
  - **`GET /api/groups/invite/:inviteToken`** (com `optionalAuth`): retorna os campos básicos do grupo (`name`, `description`, `suggestedValue`, `drawDate`, `isDrawn`) mais:
    - `isMember`: `boolean`
    - `userRequestStatus`: `'PENDING' | 'APPROVED' | 'REJECTED' | null`
    - `groupId`: incluído **apenas** quando `isMember === true`.
  - **`POST /api/groups/invite/:inviteToken/request`**: verifica grupo existente (`404`), se o usuário já é membro (`409`), se o sorteio já ocorreu (`409`) e se já existe solicitação `PENDING` ou `REJECTED` (`409`). Cria registro `PENDING` em `join_requests` (e trata o caso de re-solicitação se um usuário previamente `APPROVED` tiver sido removido antes do sorteio).
  - **`POST /api/groups/join/:inviteToken`**: bloqueado com `403 Forbidden`, impedindo entrada direta sem aprovação do admin.
  - **`POST /api/groups/:groupId/requests/:requestId/respond`**: recebe `{ action: 'APPROVE' | 'REJECT' }`. Valida estritamente `group.adminId === req.user.id` (`403` caso contrário). Em transação SQLite (`db.transaction`):
    - **`APPROVE`**: valida que o grupo não foi sorteado, atualiza `join_requests` para `'APPROVED'` (`respondedAt`) e insere o usuário em `group_members` (`INSERT OR IGNORE`).
    - **`REJECT`**: atualiza `join_requests` apenas para `'REJECTED'` (`respondedAt`).
- **[server/src/routes/notifications.ts](file:///home/qualquer/%C3%81rea%20de%20trabalho/Amigo-Secreto/server/src/routes/notifications.ts)** *(novo arquivo)*
  - **`GET /api/notifications/pending-requests`** (protegido por `requireAuth`): retorna apenas pedidos com `status = 'PENDING'` dos grupos onde `g.adminId === req.user.id`, contendo:
    - `requestId`, `groupId`, `groupName`, `userName`, `userEmail`, `requestedAt`.
- **[server/src/index.ts](file:///home/qualquer/%C3%81rea%20de%20trabalho/Amigo-Secreto/server/src/index.ts)**
  - Registrada a rota `/api/notifications`.

#### Frontend
- **[client/src/types.ts](file:///home/qualquer/%C3%81rea%20de%20trabalho/Amigo-Secreto/client/src/types.ts)**
  - Adicionados os tipos `JoinRequestStatus` e `PendingJoinRequest`, e estendido `InvitePreview` com `isMember`, `userRequestStatus` e `groupId?`.
- **[client/src/lib/format.ts](file:///home/qualquer/%C3%81rea%20de%20trabalho/Amigo-Secreto/client/src/lib/format.ts)**
  - Adicionada a função `formatDateTimeBR` para exibição de data/hora no padrão `pt-BR` (tratando timestamps UTC do SQLite com segurança).
- **[client/src/pages/InvitePage.tsx](file:///home/qualquer/%C3%81rea%20de%20trabalho/Amigo-Secreto/client/src/pages/InvitePage.tsx)**
  - Envia o token de autenticação ao chamar `GET /api/groups/invite/:token` e recarrega o estado ao autenticar.
  - Estados exibidos ao usuário logado:
    - **Não membro (grupo aberto):** botão **"Pedir para entrar no grupo"** (`POST /api/groups/invite/:token/request`).
    - **`PENDING`:** botão desabilitado com **"Solicitação enviada! Aguardando aprovação do administrador."**
    - **`REJECTED`:** aviso informando que a solicitação foi recusada pelo administrador.
    - **`isMember === true`:** confirmação e botão para acessar o grupo.
    - **Grupo sorteado (não membro):** aviso de grupo trancado e link para `/dashboard`.
- **[client/src/components/NotificationsMenu.tsx](file:///home/qualquer/%C3%81rea%20de%20trabalho/Amigo-Secreto/client/src/components/NotificationsMenu.tsx)** *(novo arquivo)*
  - Ícone de sino no header com contador numérico de solicitações pendentes.
  - Atualização automática na montagem, ao abrir o popover, após cada resposta e via polling a cada 30 segundos.
  - Popover listando cada pedido com nome, e-mail, nome do grupo, data/hora formatada em `pt-BR` e botões **Aceitar** (verde) e **Recusar** (vermelho).
  - Fecha ao clicar fora ou pressionar `Escape`.
  - Dispara o evento `sorteioseguro:request-responded` após aprovar/recusar para atualizar automaticamente a tela aberta.
- **[client/src/components/AppLayout.tsx](file:///home/qualquer/%C3%81rea%20de%20trabalho/Amigo-Secreto/client/src/components/AppLayout.tsx)**
  - Integrado `NotificationsMenu` no header para usuários autenticados.
- **[client/src/pages/GroupDetailPage.tsx](file:///home/qualquer/%C3%81rea%20de%20trabalho/Amigo-Secreto/client/src/pages/GroupDetailPage.tsx)** e **[client/src/pages/DashboardPage.tsx](file:///home/qualquer/%C3%81rea%20de%20trabalho/Amigo-Secreto/client/src/pages/DashboardPage.tsx)**
  - Ouvem o evento `sorteioseguro:request-responded` para recarregar membros/grupos automaticamente quando o admin aprova uma solicitação.

---

## Resumo de Arquivos Modificados e Criados

| Tipo | Arquivo | Alteração |
|---|---|---|
| Criado | `server/src/routes/notifications.ts` | Rota `GET /api/notifications/pending-requests` |
| Criado | `client/src/components/NotificationsMenu.tsx` | Menu/sino de notificações do admin com Aceitar/Recusar |
| Modificado | `server/src/db.ts` | Tabela `join_requests` e índices |
| Modificado | `server/src/middleware/auth.ts` | Middleware `optionalAuth` |
| Modificado | `server/src/index.ts` | Montagem de `/api/notifications` |
| Modificado | `server/src/routes/groups.ts` | Preview restrito + `userRequestStatus`/`isMember`, ocultação de `inviteToken` para não admins, mensagem 403 de convite por e-mail, bloqueio de entrada direta, rotas `/invite/:token/request` e `/:groupId/requests/:requestId/respond` |
| Modificado | `server/src/routes/groups.test.ts` | Cobertura completa de testes de integração |
| Modificado | `client/src/types.ts` | Tipos `JoinRequestStatus`, `PendingJoinRequest`, `InvitePreview` e `inviteToken?` |
| Modificado | `client/src/lib/format.ts` | Helper `formatDateTimeBR` |
| Modificado | `client/src/pages/AuthPage.tsx` | Preservação de `inviteToken` e retorno para `/convite/:token` |
| Modificado | `client/src/pages/InvitePage.tsx` | Fluxo completo de solicitação de entrada e estados |
| Modificado | `client/src/pages/GroupDetailPage.tsx` | Restrição de convites ao admin + refresh ao aprovar |
| Modificado | `client/src/pages/DashboardPage.tsx` | Refresh de grupos ao aprovar solicitação |
| Modificado | `client/src/components/AppLayout.tsx` | Inclusão do `NotificationsMenu` no header |

---

## Testes e Verificação

A suíte **[server/src/routes/groups.test.ts](file:///home/qualquer/%C3%81rea%20de%20trabalho/Amigo-Secreto/server/src/routes/groups.test.ts)** foi atualizada para cobrir:
- `GET /api/groups/invite/:inviteToken` retornando apenas campos básicos + `isMember` e `userRequestStatus` (público, pendente, aprovado e recusado).
- `404` para token de convite inexistente.
- `403` em `GET /api/groups/:id` para não membros e usuários recusados.
- `403` na rota legada `POST /api/groups/join/:inviteToken`.
- Omissão de `inviteToken` em `GET /api/groups` e `GET /api/groups/:id` para não admins (e presença para o admin).
- `403` em `POST /api/groups/:id/invite-email` para não admin com a mensagem exata (`200` para o admin).
- Criação de solicitação `PENDING`, bloqueio de duplicidade (`409`), bloqueio pós-sorteio (`409`) e bloqueio de re-solicitação após recusa (`409`).
- Listagem de notificações apenas para o admin do grupo e `403` quando não admin tenta responder solicitações.
- Aprovação transacional (`APPROVED` + inserção em `group_members`), recusa (`REJECTED`) e bloqueio de re-resposta (`409`).
- Manutenção da privacidade do sorteio (pares nunca vazam para o admin) e confirmação de leitura.

**Resultados da última execução:**
- `npm test`: **6/6 testes passaram** (`2` suites, `0` falhas).
- `npm run build` (`server` e `client`): concluído sem erros (`tsc -p tsconfig.json` + `tsc -b && vite build`).

---

## Observações
- O `README.md` ainda descreve o comportamento antigo de entrada automática pelo link de convite e pode ser atualizado futuramente se desejado.
- Os testes Playwright em `testes-playwright/` não foram executados/alterados nesta sessão.
