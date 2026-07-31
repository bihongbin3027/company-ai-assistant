import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import { ChatCompletionMessageParam, ChatCompletionToolMessageParam } from 'openai/resources/chat/completions';
import { McpClientService, UserContext } from '../mcp-client/mcp-client.service';
import { PinoLoggerService } from '../common/logger/pino-logger.service';

/** 流式事件类型, SSE 推给前端 */
export type StreamEvent =
  | { type: 'text'; text: string }
  | { type: 'thinking'; text: string }
  | { type: 'tool_call'; name: string; args: Record<string, unknown> }
  | { type: 'tool_result'; name: string; result: unknown }
  | { type: 'done'; finishReason: string }
  | { type: 'error'; message: string };

/**
 * 默认系统提示词 - 每次 chat 都会自动注入到 messages 开头 (如果没有 system 消息)
 * 缺 system 提示时, 多数 LLM 会返回空内容 + finish_reason=stop, 这就是用户报的现象
 */
const DEFAULT_SYSTEM_PROMPT = `你是"企业 AI 助手", 服务于企业内部员工。请用简洁专业的中文回答问题。

你的能力:
1. 直接回答常识性、流程性问题
2. 当用户问到员工资料 (姓名/部门/职位/上级) 时, 调用 get_user_profile 工具
3. 当用户问到公司制度 (年假/报销/远程办公/晋升等) 时, 调用 query_company_policy 工具
4. 工具返回后, 用自然语言总结给用户, 不要直接贴 JSON

注意:
- 不要编造工具未返回的信息
- 不确定时主动建议用户换个问法
- 保持礼貌、简洁`;

@Injectable()
export class LlmService {
  private readonly client: OpenAI;
  private readonly model: string;
  /** Function Calling 最大递归层数, 防呆 */
  private readonly maxToolRounds = 5;
  /** runLoop 与 chatStream 之间的桥: 把 LLM 思考段暂存, 流式时再 emit 出去 */
  private _lastThinking = '';

  constructor(
    private readonly logger: PinoLoggerService,
    private readonly config: ConfigService,
    private readonly mcp: McpClientService,
  ) {
    this.client = new OpenAI({
      apiKey: this.config.get<string>('MINIMAX_API_KEY'),
      baseURL: this.config.get<string>('MINIMAX_BASE_URL'),
    });
    this.model = this.config.get<string>('MINIMAX_MODEL', 'MiniMax-M3');
  }

  /** 同步入口: 跑完整个 function calling 闭环, 返回最终文本 */
  async chat(
    messages: ChatCompletionMessageParam[],
    ctx: UserContext,
  ): Promise<string> {
    const final = await this.runLoop(this.withSystemPrompt(messages), ctx);
    return final.text;
  }

  /**
   * 流式入口: 每次 LLM 增量文本 / 工具调用都通过 emit 推出去。
   * 调用方用 for await (const ev of stream) 消费。
   *
   * 注: runLoop 内部用非流式 chat.completions.create, 拿到完整回复才返回。
   * 这里把 final.text 一次性当作 text 事件 yield 出去, 前端表现与流式一致 (只是没有 token-by-token 打字效果)。
   * 真正的 token 级流式需要把 runLoop 改成 OpenAI 的 stream:true 模式, 后续可优化。
   */
  async *chatStream(
    messages: ChatCompletionMessageParam[],
    ctx: UserContext,
  ): AsyncGenerator<StreamEvent> {
    const final = await this.runLoop(this.withSystemPrompt(messages), ctx);
    if (this._lastThinking) {
      yield { type: 'thinking', text: this._lastThinking };
      this._lastThinking = '';
    }
    if (final.text) {
      yield { type: 'text', text: final.text };
    }
    yield { type: 'done', finishReason: final.finishReason };
  }

  /**
   * 如果 messages 开头没有 system 消息, 自动注入默认 system prompt。
   * 用户自定义 system 消息会覆盖默认值。
   */
  private withSystemPrompt(
    messages: ChatCompletionMessageParam[],
  ): ChatCompletionMessageParam[] {
    if (messages.length > 0 && messages[0].role === 'system') {
      return messages;
    }
    return [
      { role: 'system', content: DEFAULT_SYSTEM_PROMPT },
      ...messages,
    ];
  }

  /**
   * 把 <think>...</think> 块从 LLM 输出里剥出来, 拆成 thinking + text 两段。
   * - 思考类模型 (MiniMax-M3 / o1 / o3 / DeepSeek-R1 等) 默认会把推理过程包在 <think> 里
   * - 多个 think 块连续出现时按出现顺序累加到 thinking
   * - 没有 think 块时 thinking 为空, text 等于原 content
   */
  private splitThinkTags(content: string): { thinking: string; text: string } {
    const thinkRe = /<think>([\s\S]*?)<\/think>/g;
    let thinking = '';
    let m: RegExpExecArray | null;
    while ((m = thinkRe.exec(content)) !== null) {
      thinking += (thinking ? '\n\n' : '') + m[1].trim();
    }
    const text = content.replace(thinkRe, '').trim();
    return { thinking, text };
  }

  // ----------------- 内部: Function Calling 循环 -----------------

  private async runLoop(
    messages: ChatCompletionMessageParam[],
    _ctx: UserContext,
  ): Promise<{ text: string; finishReason: string }> {
    const tools = this.mcp.getOpenAITools();

    for (let round = 0; round < this.maxToolRounds; round++) {
      this.logger.debug(`[LlmService] round=${round} model=${this.model} messages=${messages.length} tools=${tools.length}`);

      const completion = await this.client.chat.completions.create({
        model: this.model,
        messages,
        tools: tools.length ? tools : undefined,
        tool_choice: tools.length ? 'auto' : undefined,
        temperature: 0.7,
      });

      const choice = completion.choices[0];
      if (!choice) {
        this.logger.warn('[LlmService] LLM 返回了空的 choices 数组');
        return { text: '', finishReason: 'no_choice' };
      }
      const message = choice.message;
      const finishReason = choice.finish_reason;

      // 调试日志: 看 LLM 实际返回了什么
      this.logger.debug(
        `[LlmService] finish_reason=${finishReason} content_len=${message.content?.length ?? 0} tool_calls=${message.tool_calls?.length ?? 0}`,
      );
      if (message.content) {
        this.logger.debug(`[LlmService] content preview: ${message.content.slice(0, 200)}`);
      }

      // 1) 直接出文本 -> 收尾
      if (finishReason === 'stop' || !message.tool_calls?.length) {
        const raw = message.content ?? '';
        // 思考类模型 (MiniMax-M3 / o1 / DeepSeek-R1) 会把推理过程放在 <think>...</think> 里
        // 解析成 thinking + text 两段, 推到前端可分别渲染
        const { thinking, text } = this.splitThinkTags(raw);
        if (thinking) this._lastThinking = thinking;
        return { text, finishReason: finishReason ?? 'stop' };
      }

      // 2) LLM 要求调工具 -> 把 assistant message 入栈, 逐个调 MCP
      messages.push(message);

      for (const toolCall of message.tool_calls) {
        const name = toolCall.function.name;
        let parsedArgs: Record<string, unknown> = {};
        try {
          parsedArgs = JSON.parse(toolCall.function.arguments || '{}');
        } catch {
          this.logger.warn(`tool_call ${name} 参数非 JSON: ${toolCall.function.arguments}`);
        }

        let toolResult: unknown;
        let isError = false;
        try {
          toolResult = await this.mcp.callTool(name, parsedArgs, _ctx);
        } catch (err) {
          isError = true;
          toolResult = err instanceof Error ? err.message : String(err);
          this.logger.error(
            `MCP callTool failed: ${name}`,
            err instanceof Error ? err.stack : String(err),
          );
        }

        const toolMessage: ChatCompletionToolMessageParam = {
          role: 'tool',
          tool_call_id: toolCall.id,
          content: typeof toolResult === 'string' ? toolResult : JSON.stringify(toolResult),
        };
        messages.push(toolMessage);
      }
    }

    return { text: '[loop aborted: max tool rounds reached]', finishReason: 'length' };
  }
}
