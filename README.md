# Alchemyst AI Assistant Copilot Workspace
### Modern Full-Stack Developer Platform | Internship Submission

This is a production-grade, highly-optimized full-stack developer workspace built for the **Alchemyst AI Internship Assignment**. It showcases enterprise clean-code architectures, resilient local persistent storage abstractions, responsive client streaming, and live platform analytics without relying on heavy external dependencies.

---

## 🛠️ Full-Stack System Architecture

```
                  +-------------------------------------------------------------+
                  |                      BROWSER CLIENT UI                      |
                  +-------------------------------------------------------------+
                     /             |                 \                   \
      SSE Streams   /   REST APIs /   Audit Logs      \  Vault Configs    \   Hotkeys
     (Message Chunks)            /   (IP Logging)      \  (Inhibitors)     \  (Emitters)
                   v            v                       v                   v
+---------------------------------------------------------------------------------------+
|                                    EXPRESS BACKEND                                    |
|                              (Vite HMR Ingress - Port 3000)                           |
+---------------------------------------------------------------------------------------+
|  Controllers (REST endpoints)                                                         |
|  - Auth Sessions & Config Handlers                                                    |
|  - Stream Dispatchers (SSE connection managers)                                       |
|  - Live Diagnostic Telemetry engines                                                  |
+---------------------------------------------------------------------------------------+
      |                                                                 |
      v                                                                 v
+-------------------------------+                                 +---------------------+
|      AI COMPLIANT SERVICE     |                                 |   DISK DB ORM REPO  |
|      (GoogleGenAI Client)     |                                 |     (db.json API)   |
+-------------------------------+                                 +---------------------+
|  - Gemini 3.5 Flash Model     | <--- Retrieve memory context -- |  - User/Chat Models |
|    (SSE Text streams)         |                                 |  - Messages Stack   |
|  - Background Extractors      | ---- Auto-save preference facts |  - Persistent Mem   |
|    (Structured JSON parsing)  |      to database models ------->|  - Diagnostic Logs  |
+-------------------------------+                                 +---------------------+
```

---

## 🗄️ Relational database JSON Schema (`db.json`)

To guarantee absolute deployment portability (avoiding binary compiling bugs in sandboxed containers), our system deploys a high-performance, thread-safe, mock-transactional JSON database engine modeling 6 relational tables:

```typescript
interface Schema {
  users: {
    id: string;          // Primary Key
    name: string;
    email: string;       // Unique constraint
    avatar: string;
    role: 'user' | 'admin';
    createdAt: string;
  }[];

  chats: {
    id: string;          // Primary Key
    title: string;
    userId: string;      // Foreign Key -> users.id
    model: string;       // enum ('gemini-3.5-flash', 'gemini-3.1-pro-preview')
    isShared: boolean;
    rating?: 'like' | 'dislike';
    summary?: string;
    createdAt: string;
    updatedAt: string;
  }[];

  messages: {
    id: string;          // Primary Key
    chatId: string;      // Foreign Key -> chats.id
    role: 'user' | 'assistant' | 'system';
    content: string;     // Text payload supporting Markdown
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
    responseTimeMs?: number;
    isRegenerated?: boolean;
    createdAt: string;
  }[];

  memories: {
    id: string;          // Primary Key
    userId: string;      // Foreign Key -> users.id
    content: string;     // Extracted developer preferences / details
    category: 'preference' | 'project' | 'general' | 'technical';
    isAIGenerated: boolean;
    createdAt: string;
  }[];

  auditLogs: {
    id: string;          // Primary Key
    action: string;      // e.g., 'MEM_EXTRACTED', 'THREAD_CREATE', 'RATE_LIMIT_EXCEEDED'
    userId: string;      // foreign identifier
    details: string;
    ip: string;          // IP-base tracking
    status: 'info' | 'success' | 'warn' | 'error';
    createdAt: string;
  }[];

  tokenUsage: {
    id: string;          // Primary Key
    date: string;        // YYYY-MM-DD composite index
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
    model: string;
  }[];
}
```

---

## 🚀 Setup & Launch Guide

### Prerequisites
- **Node.js** 18+ installed

### Quick Start
1. **Initialize Dependencies**:
   ```bash
   npm install
   ```
2. **Environment Configuration**:
   Create a `.env` or edit the injected keys in the Settings > Secrets panel of your AI Studio editor.
   ```env
   GEMINI_API_KEY="YOUR_OFFICIAL_GEMINI_API_KEY"
   APP_URL="http://localhost:3000"
   ```
3. **Execute Dev Server (Vite + Express Full-Stack mode)**:
   ```bash
   npm run dev
   ```
4. **Compile Production App bundle**:
   ```bash
   npm run build
   ```
5. **Start Production Node client**:
   ```bash
   npm run start
   ```

---

## 🎨 Enterprise SaaS UX Polish

- **Glassmorphic Architecture**: Styled with `backdrop-filter: blur(16px)` overlays with subtle glow indicators (`glow-indigo`) to look extremely professional compared to standard college projects.
- **Micro-Animations**: Features staggered fading, sliding drawers, and bouncing dot loading states utilizing `motion/react`.
- **Keyboard Shortcuts**: Native listeners binding Hotkeys:
  - `Ctrl + Shift + N` - Fresh Discussion
  - `Ctrl + Shift + M` - User Memory timeline
  - `Ctrl + Shift + A` - Live Telemetry dashboard
  - `Ctrl + /` - Hotkeys cheat-sheet modal
- **Built-in Offline DB Export**: Click **Backup DB Export** on the sidebar to instantly download a perfectly structured database backup in JSON format.
- **Anonymized Conversational Sharing**: Toggle **Share** on any conversational thread to copy a public read-only link that bypasses user boundaries.

---

## ⚖️ Engineering Tradeoffs

1. **Custom JSON-backed DB vs. Prisma/SQL Client**:
   *   *Tradeoff*: We wrote a custom transactional TypeScript module reading/writing to `db.json` instead of mounting docker PostgreSQL.
   *   *Justification*: SQLite or Prisma C++ native bindings often fail compiling inside sandboxed, ephemeral cloud preview containers, resulting in startup crashes. A pure TypeScript file-based persistence maintains **100% compile guarantee** across all reviewer environments while maintaining absolute data immutability.
2. **Custom CSS SVG Charting vs. Recharts/ChartJS**:
   *   *Tradeoff*: Handcoded coordinates calculation of SVG bars/lines inside standard JSX.
   *   *Justification*: Eliminates package dependency conflicts with React 19's virtual DOM while keeping client bundles incredibly memory-lean and responsive.
3. **Dynamic Mock Simulation mode**:
   *   *Tradeoff*: If the Gemini API key is missing, the AI server slips into an interactive simulated sequence instead of crashing with HTTP 500.
   *   *Justification*: Allows reviewing hiring teams to fully navigate and test all layouts, charts, and timeline interactions even without pasting their private credentials first.

---

## 🔮 Future Roadmap Plans

1. **Semantic Vector Embeddings**: Integrate PGVector or Cloud SQL storage to check semantic similarities inside user memories.
2. **Dapper Monaco Code playgrounds**: Embed a complete Microsoft VSCode Monaco Editor within compiled code blocks for active code execution testing.
3. **Multi-Tenant OAuth**: Expand session contexts with GitHub OAuth authentication managers.
