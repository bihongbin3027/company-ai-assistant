/**
 * HttpLoggerMiddleware - 每个 HTTP 请求打一行 access log
 *   格式: [context] METHOD path status duration - ip
 *   level 跟状态码走: 2xx/3xx=info(绿), 4xx=warn(黄), 5xx=error(红)
 *   监听 'finish' 事件: 响应完整发送后再打, 此时 statusCode 才有值
 *   也监听 'close': 防止客户端中途断开拿不到日志
 */
import { Injectable, NestMiddleware } from '@nestjs/common';
import type { Request, Response, NextFunction } from 'express';
import { PinoLoggerService } from '../logger/pino-logger.service';

@Injectable()
export class HttpLoggerMiddleware implements NestMiddleware {
  constructor(private readonly logger: PinoLoggerService) {}

  use(req: Request, res: Response, next: NextFunction): void {
    const start = Date.now();
    const { method, originalUrl, ip } = req;

    const emit = (): void => {
      // 避免重复打 (finish + close 会都触发)
      if (res.headersSent === false && res.writableEnded === false) return;
      if ((req as Request & { _logged?: boolean })._logged) return;
      (req as Request & { _logged?: boolean })._logged = true;

      const duration = Date.now() - start;
      const status = res.statusCode;
      const line = `${method} ${originalUrl} ${status} ${duration}ms - ${ip ?? '-'}`;

      if (status >= 500) this.logger.error(line, 'HttpLogger');
      else if (status >= 400) this.logger.warn(line, 'HttpLogger');
      else this.logger.log(line, 'HttpLogger');
    };

    res.on('finish', emit);
    res.on('close', emit);

    next();
  }
}
