/**
 * 工具注册中心。
 * 新增工具: 实现 ToolHandler, 在 registerAllTools() 中 push。
 */
import type { Tool } from '@modelcontextprotocol/sdk/types.js';
import {
  getUserProfileDefinition,
  getUserProfileHandler,
} from './get-user-profile.js';
import {
  queryCompanyPolicyDefinition,
  queryCompanyPolicyHandler,
} from './query-company-policy.js';

export type ToolHandler = (args: Record<string, unknown>) => Promise<{
  content: Array<{ type: 'text'; text: string }>;
  isError?: boolean;
}>;

export class ToolRegistry {
  private readonly tools = new Map<string, { definition: Tool; handler: ToolHandler }>();

  register(definition: Tool, handler: ToolHandler): void {
    this.tools.set(definition.name, { definition, handler });
  }

  listTools(): Tool[] {
    return Array.from(this.tools.values()).map((entry) => entry.definition);
  }

  getHandler(name: string): ToolHandler | undefined {
    return this.tools.get(name)?.handler;
  }
}

export function registerAllTools(): ToolRegistry {
  const registry = new ToolRegistry();
  registry.register(getUserProfileDefinition, getUserProfileHandler);
  registry.register(queryCompanyPolicyDefinition, queryCompanyPolicyHandler);
  return registry;
}
