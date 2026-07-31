/**
 * PinoLoggerService - 二次封装的 NestJS LoggerService
 *   - 底层 pino + pino-pretty
 *   - dev 模式自动 colorize (info=绿 / warn=黄 / error=红 / debug=青 / fatal=紫红)
 *   - prod 模式用 JSON 结构化输出
 *   - 替换后, 全局 NestJS Logger (main.ts app.useLogger) 自动走这里
 */
import { Injectable, LoggerService, LogLevel } from '@nestjs/common';
import { pino, type Logger as PinoLogger } from 'pino';

@Injectable()
export class PinoLoggerService implements LoggerService {
  private readonly logger: PinoLogger;

  constructor() {
    const isDev = process.env.NODE_ENV !== 'production';
    this.logger = pino({
      level: process.env.LOG_LEVEL || (isDev ? 'debug' : 'info'),
      base: undefined, // 去掉 pid/hostname 这些, 简洁
      timestamp: pino.stdTimeFunctions.isoTime,
      ...(isDev
        ? {
            transport: {
              target: 'pino-pretty',
              options: {
                colorize: true,
                translateTime: 'SYS:HH:MM:ss.l',
                ignore: 'pid,hostname',
                singleLine: false,
                // 颜色映射: 50 错误红 / 40 warn 黄 / 30 info 绿 / 20 debug 青
                customColors: 'error:red, warn:yellow, info:green, debug:cyan, fatal:magenta, trace:gray',
              },
            },
          }
        : {}),
    });
  }

  log(message: unknown, context?: string): void {
    this.logger.info({ context }, this.toMsg(message));
  }
  warn(message: unknown, context?: string): void {
    this.logger.warn({ context }, this.toMsg(message));
  }
  error(message: unknown, trace?: string, context?: string): void {
    this.logger.error({ context, trace }, this.toMsg(message));
  }
  debug(message: unknown, context?: string): void {
    this.logger.debug({ context }, this.toMsg(message));
  }
  verbose(message: unknown, context?: string): void {
    this.logger.trace({ context }, this.toMsg(message));
  }
  fatal(message: unknown, context?: string): void {
    this.logger.fatal({ context }, this.toMsg(message));
  }
  setLogLevels(_levels: LogLevel[]): void {
    // pino 不支持动态切级别 (transport 已绑死), 留空占位
  }

  /** 暴露底层 pino 实例, 过滤器/服务可用 (例: filters 里要打长字符串) */
  raw(): PinoLogger {
    return this.logger;
  }

  private toMsg(msg: unknown): string {
    if (typeof msg === 'string') return msg;
    if (msg instanceof Error) return msg.stack ?? msg.message;
    try {
      return JSON.stringify(msg);
    } catch {
      return String(msg);
    }
  }
}
