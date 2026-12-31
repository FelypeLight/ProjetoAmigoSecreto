# 🎁 SorteioSeguro — Amigo Secreto

MVP completo de uma aplicação web para sorteio de **Amigo Secreto**, com foco em simplicidade, design moderno/festivo (mobile-first), sigilo real e integridade de dados.

## ✨ Principais Recursos

- **Autenticação JWT + bcrypt:** Cadastro e login com validação de e-mail único e proteção de rotas privadas.
- **Gestão de Grupos (Dashboard):** Criação de grupos com descrição/regras, valor sugerido (armazenado em centavos), data do sorteio e data da revelação.
- **Convites Fáceis (`/convite/:token`):** Link único compartilhável com cópia em 1 clique, botão para WhatsApp e serviço isolado de envio de e-mail (pronto para plugar Resend/Nodemailer). Se o convidado não estiver logado, cria conta ou entra e é inserido **automaticamente** no grupo.
- **Motor de Sorteio Seguro (Derangement em Ciclo Único):**
  - Mínimo de **3 participantes**.
  - Usa `crypto.randomInt` (CSPRNG) para gerar um ciclo único Hamiltoniano: ninguém tira a si mesmo, ninguém sofre troca mútua direta (`A ↔ B`) e todos dão/recebem exatamente 1 presente.
  - Restrições de integridade também aplicadas no banco SQLite (`UNIQUE` + `CHECK (giverId != receiverId)`).
- **Sigilo Total:** Nem o administrador vê quem tirou quem via interface ou resposta da API. Após o sorteio, o grupo é **trancado** contra adição/remoção de membros.
- **Confirmação de Leitura:** O grupo exibe apenas `✅ Já visualizou` ou `⏳ Pendente` por participante.
- **Revelação Interativa:** Cartão 3D clicável com efeito de confete leve e exibição das dicas de presente (`wishlist`) do amigo sorteado.

## 🗂 Estrutura do Projeto

```text
Amigo-Secreto/
├── client/                  # React + TypeScript + Vite + Tailwind + Lucide
│   └── src/
│       ├── components/      # Layout, rotas protegidas, modais
│       ├── context/         # AuthContext (JWT) e ToastContext
│       ├── lib/             # Cliente API e formatadores (BRL, datas)
│       └── pages/           # Landing, Login/Cadastro, Dashboard, Convite, Grupo, Revelação
├── server/                  # Node.js + Express + TypeScript + SQLite (better-sqlite3)
│   └── src/
│       ├── middleware/      # Autenticação JWT
│       ├── routes/          # auth.ts e groups.ts (+ testes de integração)
│       └── services/        # drawEngine.ts (+ testes unitários) e emailService.ts
├── Dockerfile               # Build multi-stage pronto para produção
├── .env.example
└── package.json
```

## 🚀 Como rodar localmente

### Pré-requisitos
- Node.js 20+ (recomendado Node 22+)
- npm 10+

### 1. Instalar dependências
```bash
npm run install:all
```

### 2. Configurar variáveis de ambiente (opcional em dev)
```bash
cp .env.example server/.env
```

### 3. Iniciar Frontend + Backend em modo desenvolvimento
```bash
npm run dev
```
- **Frontend:** `http://localhost:5173`
- **API:** `http://localhost:3001/api/health`

### 4. Rodar os testes automatizados (motor de sorteio + privacidade da API)
```bash
npm test
```

### 5. Build de produção
```bash
npm run build
npm start
```

## 🐳 Docker

```bash
docker build -t sorteioseguro .
docker run -p 3001:3001 \
  -e JWT_SECRET="defina-um-segredo-forte" \
  -e CLIENT_URL="http://localhost:3001" \
  -v sorteioseguro-data:/app/data \
  sorteioseguro
```

Acesse `http://localhost:3001`.

## 🔌 Endpoints Principais da API

| Método | Rota | Descrição |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Cadastro de usuário (nome, e-mail, senha) |
| `POST` | `/api/auth/login` | Login e emissão de JWT |
| `GET` | `/api/auth/me` | Validação da sessão atual |
| `GET` | `/api/groups` | Lista grupos administrados e participados |
| `POST` | `/api/groups` | Cria um novo grupo |
| `GET` | `/api/groups/invite/:inviteToken` | Prévia pública do convite |
| `POST` | `/api/groups/join/:inviteToken` | Entra no grupo pelo link de convite |
| `GET` | `/api/groups/:id` | Detalhes + status de leitura (sem pares) |
| `PATCH` | `/api/groups/:id/wishlist` | Atualiza dicas de presente do usuário |
| `DELETE` | `/api/groups/:id/members/:memberId` | Admin remove membro antes do sorteio |
| `POST` | `/api/groups/:id/invite-email` | Envia convite por e-mail (mock/Resend) |
| `POST` | `/api/groups/:id/draw` | Executa sorteio seguro (Admin, ≥ 3 pessoas) |
| `GET` | `/api/groups/:id/my-match` | Retorna apenas o par do usuário e marca `hasViewedDraw = true` |
# teste
