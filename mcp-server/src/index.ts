#!/usr/bin/env node
/**
 * MCP Server 入口 - stdio 传输
 *
 * 业务工具注册在 tools/ 目录, 通过 registerAllTools() 加载。
 * 调试日志走 console.error, 严禁 console.log, 否则会污染 stdio JSON-RPC 流。
 */
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';

import { registerAllTools } from './tools/index.js';

const server = new Server(
  {
    name: 'company-ai-mcp-server',
    version: '0.1.0',
  },
  {
    capabilities: {
      tools: {},
    },
  },
);

// 工具注册表 - 由 registerAllTools 注入 handlers
const toolRegistry = registerAllTools();

server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: toolRegistry.listTools(),
  };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;
  const handler = toolRegistry.getHandler(name);
  if (!handler) {
    throw new Error(`Unknown tool: ${name}`);
  }
  return handler(args ?? {});
});

async function main(): Promise<void> {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  // 必须用 stderr: stdio 已被 JSON-RPC 占用
  console.error('[mcp-server] company-ai-mcp-server started on stdio');
}

main().catch((err) => {
  console.error('[mcp-server] fatal error:', err);
  process.exit(1);
});
