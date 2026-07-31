# Tauri 桌面客户端

Tauri 2 + React 18 + TypeScript + Vite。

## 前置条件

- Node.js >= 20
- **Rust 工具链** (Tauri 必需, 当前机器未装, 需先装)
  ```bash
  # Windows: 装 rustup 后, 工具链自动到位
  # https://rustup.rs/
  ```

## 安装与启动

```bash
# 1. 装前端依赖
npm install

# 2. 复制 env
cp .env.example .env

# 3. 启动 dev (会触发 Rust 编译, 首次较慢)
npm run tauri:dev
```

## 目录结构

```
tauri-desktop-app/
├── src/                      # React 前端
│   ├── api/client.ts         # Axios 实例 + Bearer 拦截器
│   ├── stores/auth.ts        # Zustand auth 状态 (持久化)
│   ├── pages/
│   │   ├── LoginPage.tsx     # Phase 4.1 完善
│   │   └── ChatPage.tsx      # Phase 4.2 完善
│   ├── App.tsx               # 顶层路由: 未登录→LoginPage, 登录后→ChatPage
│   ├── main.tsx
│   └── index.css
├── src-tauri/                # Rust 后端 + Tauri 配置
│   ├── Cargo.toml
│   ├── tauri.conf.json
│   ├── capabilities/default.json
│   └── src/
│       ├── main.rs
│       └── lib.rs
├── package.json
└── vite.config.ts
```

## 图标

Tauri 需要 `src-tauri/icons/` 下的图标文件。**当前未提供, 启动会报错**。

补图标的两种方式:
1. 把任意 1024x1024 PNG 放到根目录, 跑 `npm run tauri icon ./your-logo.png`, 自动生成全套
2. 直接下载 Tauri 官方示例图标放到 `src-tauri/icons/`

## Phase 进度

- [x] Phase 1.2 脚手架 + Axios 拦截器
- [ ] Phase 4.1 登录拦截 + pendingMessage 重发
- [ ] Phase 4.2 流式聊天 + MCP 工具状态卡片
