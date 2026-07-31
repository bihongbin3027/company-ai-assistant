# NestJS Gateway

`company-ai-assistant` 的 API 网关。职责:

- **Auth**: 代理公网登录 API, 签发内部 JWT
- **LLM**: 调 MiniMax (OpenAI 兼容) API, 处理 Function Calling 闭环
- **MCP Client**: 启动 stdio 子进程, 与 `mcp-server` 通信
- **Chat**: 对外暴露 `/chat` 与 `/chat/stream` 接口

## 目录结构

```
nestjs-gateway/
├── src/
│   ├── main.ts                 # 入口
│   ├── app.module.ts           # 根模块, 装配 Auth/McpClient/Llm/Chat
│   ├── common/
│   │   ├── decorators/         # @CurrentUser
│   │   ├── guards/             # JwtAuthGuard
│   │   └── interfaces/         # JwtPayload / AuthenticatedUser
│   ├── auth/                   # 登录、JWT 签发/校验 (Phase 3.1)
│   ├── mcp-client/             # MCP stdio Client (Phase 3.2)
│   ├── llm/                    # MiniMax 调用 + Function Calling (Phase 3.3)
│   └── chat/                   # /chat 与 /chat/stream (Phase 3.3)
├── .env.example                # 环境变量模板
└── package.json
```

## 启动

```bash
# 1. 复制 env
cp .env.example .env
# 2. 安装依赖
npm install
# 3. 启动 (需先 build 或启动 mcp-server)
npm run start:dev
```

## 依赖版本

- NestJS 10
- @modelcontextprotocol/sdk ^1.0
- openai ^4.77 (兼容 MiniMax OpenAI 协议)
- passport-jwt
