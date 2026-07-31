# MCP Server

业务侧 MCP Server, 用 stdio 传输, 由 `nestjs-gateway` 作为 Client 拉起。

## 目录

```
mcp-server/
├── src/
│   ├── index.ts                # stdio 入口
│   └── tools/
│       ├── index.ts            # 工具注册中心
│       └── ...                 # 业务工具 (Phase 2.1)
├── .env.example
└── package.json
```

## 启动

```bash
# 单测 / 调试
npm install
npm run build
npm run start

# 开发模式
npm run dev
```

## 调试注意

- **严禁 `console.log`**, 只能 `console.error`。stdio 已被 JSON-RPC 占用。
- 所有 MCP 协议字段保持小写, 工具名遵循 `snake_case`。
