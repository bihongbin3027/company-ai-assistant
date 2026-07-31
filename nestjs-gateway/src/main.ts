import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { PinoLoggerService } from './common/logger/pino-logger.service';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';

async function bootstrap(): Promise<void> {
  // 实例化 logger, 直接喂给 NestFactory, 这样早期日志 (Module init 阶段) 也走 pino
  const pinoLogger = new PinoLoggerService();

  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bufferLogs: true,
  });
  app.useLogger(pinoLogger);

  // 信任上游反代, 让 request.ip 读 X-Forwarded-For 头拿到真实客户端 IP
  app.set('trust proxy', true);

  // 全局异常过滤器 (顺序: 先 HttpException, 再 AllExceptions 兜底)
  app.useGlobalFilters(
    new HttpExceptionFilter(pinoLogger),
    new AllExceptionsFilter(pinoLogger),
  );

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  app.enableCors({
    origin: true,
    credentials: true,
  });

  const config = app.get(ConfigService);
  const port = config.get<number>('PORT', 3000);

  await app.listen(port);
  pinoLogger.log(`NestJS Gateway listening on http://localhost:${port}`, 'Bootstrap');
}

bootstrap().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('Fatal bootstrap error:', err);
  process.exit(1);
});
