# company-ai-assistant

企业 AI 桌面助手, 三端架构:

| 目录 | 技术栈 | 职责 |
|------|--------|------|
| `tauri-desktop-app/` | Tauri 2 + React 18 + TS | 桌面端 UI、登录拦截、Pending 消息暂存、流式渲染 |
| `nestjs-gateway/`   | NestJS 10 + Passport JWT + OpenAI SDK | API 网关、Auth、LLM 代理、MCP Client (stdio) |
| `mcp-server/`       | Node.js + @modelcontextprotocol/sdk | 业务工具 (stdio) - get_user_profile / query_company_policy |

## 数据流

```
Tauri 客户端
   │  POST /auth/login (Bearer Token)
   ▼
NestJS Gateway
   │  调公网 Auth API (登录代理)
   │  调 MiniMax (Function Calling)
   │  spawn 子进程
   ▼
MCP Server (stdio)  ──▶  业务 DB / RAG
```

## 快速开始

### 1. 安装依赖

```bash
# 根目录 (仅装 concurrently)
npm install

# 三个子项目分别装
npm --prefix mcp-server install
npm --prefix nestjs-gateway install
npm --prefix tauri-desktop-app install
```

或一行搞定:
```bash
npm run install:all
```

### 2. 配置环境变量

```bash
# NestJS 网关
cp nestjs-gateway/.env.example nestjs-gateway/.env
# 编辑 .env, 填入:
#   - JWT_SECRET: 32 位随机串
#   - PUBLIC_AUTH_API_BASE_URL: 公网登录 API
#   - MINIMAX_API_KEY / MINIMAX_BASE_URL / MINIMAX_MODEL

# Tauri 桌面端
cp tauri-desktop-app/.env.example tauri-desktop-app/.env
# 默认 VITE_GATEWAY_URL=http://localhost:3000
```

### 3. 启动开发环境

#### 方式 A: 同时拉起 (推荐)

```bash
npm run dev
```

并行启动:
- `mcp-server` (tsx watch, stdio)
- `nestjs-gateway` (NestJS watch, http://localhost:3000)
- `tauri-desktop-app` (Tauri dev, 桌面窗口)

> ⚠️ Tauri 第一次启动会编译 Rust, 较慢; 需先装 [Rust 工具链](https://rustup.rs/)

#### 方式 B: 分步启动 (Windows)

```powershell
powershell -ExecutionPolicy Bypass -File scripts\start-dev.ps1
```

只拉起 MCP + Gateway (不依赖 Rust), 适合后端联调。

### 4. 验证链路

```bash
# 1) 健康检查: 网关返回 401 = JwtAuthGuard 生效
curl http://localhost:3000/auth/me

# 2) 登录 (用公网 API 真实账号)
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"demo","password":"demo"}'

# 3) 拿到 token 后试 chat
TOKEN="eyJhbGc..."
curl -X POST http://localhost:3000/chat \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"messages":[{"role":"user","content":"我是谁?"}]}'

# 4) 流式版本 (SSE)
curl -X POST http://localhost:3000/chat/sse-raw \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -H "Accept: text/event-stream" \
  -d '{"messages":[{"role":"user","content":"查一下年假制度"}]}' --no-buffer
```

## 关键文件速查

| 关注点 | 位置 |
|--------|------|
| MiniMax Function Calling 闭环 | `nestjs-gateway/src/llm/llm.service.ts` |
| MCP stdio Client | `nestjs-gateway/src/mcp-client/mcp-client.service.ts` |
| 登录代理公网 API | `nestjs-gateway/src/auth/auth.service.ts` |
| SSE 流式输出 | `nestjs-gateway/src/chat/chat.controller.ts` |
| 登录拦截 + pendingMessage | `tauri-desktop-app/src/pages/ChatPage.tsx` |
| 工具状态卡片渲染 | `tauri-desktop-app/src/components/MessageList.tsx` |
| MCP 工具实现 | `mcp-server/src/tools/*.ts` |

## 已知约束

- Tauri 需要 Rust 工具链; 若未装, 跳过 `npm run dev:tauri`, 用 `npm run dev:gateway` + `npm run dev:mcp` 即可
- `tauri-desktop-app/src-tauri/icons/` 未提供, 首次 `tauri:dev` 会提示; 用 `npm run tauri icon ./logo.png` 生成
- 公网登录 API URL 是占位 (`https://api.example.com`), 待真实地址填入 `nestjs-gateway/.env` 后登录链路才通
- MiniMax API Key 是占位, 需替换为真实 Key 才能走 LLM 闭环
