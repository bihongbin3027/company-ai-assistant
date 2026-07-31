/** 与 NestJS LlmService.StreamEvent 对齐 */
export type StreamEvent =
  | { type: 'text'; text: string }
  | { type: 'thinking'; text: string }
  | { type: 'tool_call'; name: string; args: Record<string, unknown> }
  | { type: 'tool_result'; name: string; result: unknown }
  | { type: 'done'; finishReason: string }
  | { type: 'error'; message: string };

export type ToolCallBlock = {
  id: string;
  name: string;
  args: Record<string, unknown>;
  status: 'pending' | 'running' | 'success' | 'error';
  result?: string;
};

/** UI 上的消息块 (统一管理 user / assistant / tool 状态) */
export type Message =
  | { id: string; role: 'user'; content: string }
  | {
      id: string;
      role: 'assistant';
      content: string;
      /** 还在接收增量时为 true */
      streaming: boolean;
      /** 这条消息期间触发的工具调用 (按顺序) */
      toolCalls: ToolCallBlock[];
    };

/** 单次会话: 一组消息 + 元信息, 持久化到 localStorage */
export interface Conversation {
  id: string;
  /** 显示在侧边栏的标题, 首次发送消息时自动取前 30 字 */
  title: string;
  messages: Message[];
  createdAt: number;
  updatedAt: number;
}
