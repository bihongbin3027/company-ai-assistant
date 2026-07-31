import { Body, Controller, Post, Res, UseGuards, Sse, MessageEvent } from '@nestjs/common';
import type { Response } from 'express';
import { Observable, from } from 'rxjs';
import { map } from 'rxjs/operators';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthenticatedUser } from '../common/interfaces/jwt-payload.interface';
import { LlmService, StreamEvent } from '../llm/llm.service';
import { ChatDto } from './dto/chat.dto';

@Controller('chat')
@UseGuards(JwtAuthGuard)
export class ChatController {
  constructor(private readonly llm: LlmService) {}

  /**
   * 同步接口: 跑完整轮次后一次性返回。
   * 适合调试或不需要流式的场景。
   */
  @Post()
  async chat(
    @Body() dto: ChatDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ reply: string }> {
    const reply = await this.llm.chat(dto.messages, {
      userId: user.userId,
      username: user.username,
      upstreamToken: user.upstreamToken,
    });
    return { reply };
  }

  /**
   * SSE 流式接口: 前端用 EventSource 或 fetch + reader 消费。
   * 每条事件 data 字段是 JSON 字符串化的 StreamEvent。
   */
  @Sse('stream')
  chatStream(
    @Body() dto: ChatDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Observable<MessageEvent> {
    const ctx = {
      userId: user.userId,
      username: user.username,
      upstreamToken: user.upstreamToken,
    };

    return from(this.llm.chatStream(dto.messages, ctx)).pipe(
      map((ev: StreamEvent) => ({ data: ev }) as MessageEvent),
    );
  }

  /**
   * 备用: 纯 SSE write 模式 (不依赖 @Sse 装饰器, 更可控)
   * 前端连 /chat/sse-raw
   */
  @Post('sse-raw')
  async chatStreamRaw(
    @Body() dto: ChatDto,
    @CurrentUser() user: AuthenticatedUser,
    @Res() res: Response,
  ): Promise<void> {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    const ctx = {
      userId: user.userId,
      username: user.username,
      upstreamToken: user.upstreamToken,
    };

    try {
      for await (const ev of this.llm.chatStream(dto.messages, ctx)) {
        res.write(`data: ${JSON.stringify(ev)}\n\n`);
      }
    } catch (err) {
      res.write(`data: ${JSON.stringify({ type: 'error', message: (err as Error).message })}\n\n`);
    } finally {
      res.end();
    }
  }
}
