# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 项目概览

企业 AI 桌面助手, **三端联合 monorepo** (npm workspaces 风格, 但各子项目独立 `package.json`)。三者必须同时跑通才能验证完整链路。

| 目录 | 技术栈 | 监听方式 | 职责 |
|------|--------|----------|------|
| `tauri-desktop-app/` | Tauri 2 + React 18 + TS + Vite | 桌面窗口 (WebView) | UI、登录拦截、pendingMessage 暂存、SSE 流式渲染 |
| `nestjs-gateway/` | NestJS 10 + Passport JWT + OpenAI SDK | `http://localhost:3000` | API 网关、Auth、LLM 代理、MCP Client (stdio) |
| `mcp-server/` | Node.js + @modelcontextprotocol/sdk | stdio (子进程) | 业务工具 (`get_user_profile` / `query_company_policy`) |

## 常用命令

根目录 (`package.json`) 通过 `npm --prefix` 调用子项目:

```bash
# 安装所有依赖 (根 + 三个子项目)
npm run install:all

# 同时拉起三端 (推荐)
npm run dev

# 只拉起后端两端 (不依赖 Rust, 适合联调)
npm run dev:gateway   # nest start --watch
npm run dev:mcp       # tsx watch src/index.ts

# Windows 一键脚本 (后台启动 MCP + Gateway)
powershell -ExecutionPolicy Bypass -File scripts\start-dev.ps1

# 单端构建
npm run build:mcp
npm run build:gateway
npm run build           # 三端依次 build

# NestJS 子命令
npm --prefix nestjs-gateway run lint
npm --prefix nestjs-gateway run start:debug
```

> 根目录没有 `lint` / `test` 顶层脚本。NestJS 端 ESLint/Prettier 已配 (但 `npm run lint` 默认不跑 typecheck), MCP 与 Tauri 端未配 lint。

## 关键架构

### 数据流

```
Tauri (React)
  │  POST /auth/login   Bearer Token
  │  POST /chat/stream  SSE (text / tool_call / tool_result / done)
  ▼
NestJS Gateway (port 3000)
  │  JwtAuthGuard ──▶ AuthService 调公网 Auth API ──▶ 签发内部 JWT
  │  LlmService.runLoop (max 5 轮 Function Calling)
  │      │  MiniMax (OpenAI 兼容) API
  │      ▼
  │  McpClientService.callTool
  ▼
MCP Server (spawn 子进程, stdio JSON-RPC)
   │
   ▼
业务 DB / RAG (当前是 mock, 写在 tools/ 内存里)
```

### NestJS 模块装配

`app.module.ts` 装配顺序: `AuthModule` → `McpClientModule` → `LlmModule` → `ChatModule`。`McpClientService` 在 `onModuleInit` 里 spawn MCP 子进程, `LlmModule` 注入 `McpClientService` 取工具列表并转 OpenAI 格式。**模块顺序很重要**: `ChatModule` 依赖 `LlmModule` 依赖 `McpClientModule`。

### Function Calling 闭环

`nestjs-gateway/src/llm/llm.service.ts` 的 `runLoop`:
1. 调 MiniMax chat.completions, 带 `tools` (来自 MCP listTools 转 OpenAI 格式)
2. `finishReason === 'stop'` 或无 `tool_calls` → 返回 `message.content`
3. 否则把 `assistant` message 入栈, 逐个 `mcp.callTool`, 结果以 `role: 'tool'` 回灌
4. 最多 5 轮, 防呆
5. **注意**: `chatStream` 走 `for await` 异步生成器, 但当前 `runLoop` 内部 `_emit` 形参未真正使用, 流式只通过最终 `done` 事件通知收尾 — 文本/工具事件未推 SSE。前端目前能看到的工具状态卡其实是 `LlmService` 没有 emit 时前端拿不到 `tool_call` / `tool_result`, 实际生产应补上。

### MCP stdio Client

`McpClientService.callTool` 把 `UserContext` (userId / upstreamToken) 合并进 args, 透传字段前缀 `_user_id` / `_upstream_token` (工具 zod schema 会忽略未声明字段)。返回的 `content[0].text` 优先按 JSON 解析, 失败则原样返回字符串。

MCP Server 启动命令由 `nestjs-gateway/.env` 的 `MCP_SERVER_CMD` + `MCP_SERVER_ARGS` 控制 (默认 `node ../mcp-server/dist/index.js`)。

### Auth 链路

`AuthService.login` 走公网 API (兼容 `token` / `access_token` / `data.token` 三种返回结构), 拿到 `upstreamToken` 后用本地 JWT 重新签发 (payload: `sub` / `username` / `upstreamToken`)。`JwtStrategy.validate` 透传回 controller。Tauri 端在 axios 拦截器里塞 Bearer, 401 自动登出。

### Tauri 端关键状态

- `stores/auth.ts` (Zustand + localStorage 持久化) 管 `token` / `isLoggedIn` / `pendingMessage`
- `pages/ChatPage.tsx`: 未登录时 `onSend` 把输入暂存到 `pendingMessage` + 弹 `LoginModal`; 登录成功后 `useEffect([isLoggedIn])` 自动重发
- `lib/sse.ts` 用 `fetch + ReadableStream` 解析 SSE (Tauri WebView 内 `EventSource` 不支持 POST, 所以后端 `/chat/sse-raw` 走 POST + 手动 `res.write('data: ...\n\n')`)
- `api/client.ts` Axios 拦截器, baseURL 走 `VITE_GATEWAY_URL`, 默认 `http://localhost:3000`

## 新增 MCP 工具流程

1. 在 `mcp-server/src/tools/` 新建 `xxx.ts`, 导出:
   - `xxxDefinition: Tool` (MCP 协议定义, name 走 snake_case)
   - `xxxHandler: ToolHandler` (zod safeParse 校验参数, 返回 `{ content: [{ type: 'text', text }], isError? }`)
2. 在 `mcp-server/src/tools/index.ts` 的 `registerAllTools()` 中 `registry.register(xxxDefinition, xxxHandler)`
3. **不要在 mcp-server 用 `console.log`** — 会污染 stdio JSON-RPC 流, 调试日志走 `console.error`
4. 重启 gateway (`McpClientService.onModuleInit` 启动时 `listTools` 一次, 不热更新)

## 已知约束 / 容易踩的坑

- **Tauri 需要 Rust 工具链**, 未装的话 `npm run dev:tauri` 启动失败; 单独调试后端用 `npm run dev:gateway` + `npm run dev:mcp` 即可
- `tauri-desktop-app/src-tauri/icons/` 未提供, 首次 `tauri:dev` 会提示缺图标; 用 `npm run tauri icon ./logo.png` 生成
- 公网登录 API 是占位 `https://api.example.com`, MiniMax API Key 也是占位, 填入 `nestjs-gateway/.env` 前登录/LLM 链路不通
- 三端各自独立 `package.json` + 独立 `tsconfig.json`, 根 `package.json` 只负责 `concurrently` 编排, **不要把依赖装到根目录**
- `nestjs-gateway` 默认 `MCP_SERVER_ARGS=../mcp-server/dist/index.js` — 改了 MCP 代码需 `npm --prefix mcp-server run build` 后 gateway 才能拉到新工具, 或开发期改成 `MCP_SERVER_ARGS=tsx ../mcp-server/src/index.ts`
- `tsconfig.build.json` 与 `tsconfig.json` 共存, `nest build` 只编译 `tsconfig.build.json` 指定的入口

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
| Zustand auth 状态 | `tauri-desktop-app/src/stores/auth.ts` |
| SSE 客户端解析 | `tauri-desktop-app/src/lib/sse.ts` |
