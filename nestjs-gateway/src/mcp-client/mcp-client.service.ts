import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import type { Tool as McpTool } from '@modelcontextprotocol/sdk/types.js';
import { PinoLoggerService } from '../common/logger/pino-logger.service';

/** OpenAI / MiniMax Function Calling 格式 */
export interface OpenAITool {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

/** 用户上下文 - 调用 MCP 时透传给工具 */
export interface UserContext {
  userId: string;
  username?: string;
  upstreamToken?: string;
}

/**
 * McpClientService
 *   - onModuleInit: 启动 stdio 子进程, 连接 MCP Server
 *   - getOpenAITools: 把 MCP tools 转换成 OpenAI Function Calling 格式
 *   - callTool: 调 MCP 工具, 合并 user context 到 args
 */
@Injectable()
export class McpClientService implements OnModuleInit, OnModuleDestroy {
  private client: Client | null = null;
  private mcpTools: McpTool[] = [];

  constructor(
    private readonly logger: PinoLoggerService,
    private readonly config: ConfigService,
  ) {}

  async onModuleInit(): Promise<void> {
    const cmd = this.config.get<string>('MCP_SERVER_CMD', 'node');
    const argsStr = this.config.get<string>('MCP_SERVER_ARGS', '');
    const args = argsStr ? argsStr.split(' ').filter(Boolean) : [];

    this.logger.log(`Spawning MCP server: ${cmd} ${args.join(' ')}`);

    const transport = new StdioClientTransport({ command: cmd, args });

    this.client = new Client(
      { name: 'nestjs-mcp-client', version: '0.1.0' },
      { capabilities: {} },
    );
    await this.client.connect(transport);

    const { tools } = await this.client.listTools();
    this.mcpTools = tools;
    this.logger.log(`MCP client connected, ${tools.length} tools: ${tools.map((t) => t.name).join(', ')}`);
  }

  async onModuleDestroy(): Promise<void> {
    await this.client?.close();
    this.client = null;
    this.mcpTools = [];
  }

  /** 转成 MiniMax / OpenAI tools 格式, 直接喂给 chat.completions */
  getOpenAITools(): OpenAITool[] {
    return this.mcpTools.map((tool) => ({
      type: 'function',
      function: {
        name: tool.name,
        description: tool.description ?? '',
        parameters: (tool.inputSchema ?? { type: 'object', properties: {} }) as Record<string, unknown>,
      },
    }));
  }

  /**
   * 执行 MCP 工具。
   * - 把 user context 合并进 args (工具 zod schema 会忽略未声明字段)
   * - 统一返回 content[0].text 解析后的 JSON / 字符串
   */
  async callTool(
    name: string,
    args: Record<string, unknown>,
    ctx: UserContext,
  ): Promise<unknown> {
    if (!this.client) {
      throw new Error('MCP client not initialized');
    }
    const merged = {
      ...args,
      // 透传字段: 工具可以选择性使用
      _user_id: ctx.userId,
      _upstream_token: ctx.upstreamToken,
    };

    this.logger.debug(`MCP callTool: ${name} ${JSON.stringify(merged)}`);

    const result = await this.client.callTool({ name, arguments: merged });

    // MCP 返回 { content: [{ type: 'text', text: '...' }], isError? }
    const blocks = (result as { content?: Array<{ type: string; text?: string }> }).content ?? [];
    const firstText = blocks.find((b) => b.type === 'text')?.text ?? '';

    try {
      return JSON.parse(firstText);
    } catch {
      return firstText;
    }
  }
}
