/**
 * LoggerModule - 全局模块, 导出 PinoLoggerService
 *   - 其他 module 直接 inject PinoLoggerService
 *   - main.ts 通过 app.useLogger(app.get(PinoLoggerService)) 接管 NestJS 内置 logger
 */
import { Global, Module } from '@nestjs/common';
import { PinoLoggerService } from './pino-logger.service';

@Global()
@Module({
  providers: [PinoLoggerService],
  exports: [PinoLoggerService],
})
export class LoggerModule {}
