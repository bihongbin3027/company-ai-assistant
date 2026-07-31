/**
 * AllExceptionsFilter - 全兜底异常过滤器
 *   - 捕获所有未处理的异常 (HttpException 已被 HttpExceptionFilter 优先吃掉)
 *   - 按指定格式打日志 (Request url / Method / IP / Status / Response)
 *   - 5xx 走 fatal, 其他走 error
 *   - 响应统一用 ResponseHelper 体: { code, data, message, timestamp }
 */
import {
  ArgumentsHost,
  BadRequestException,
  Catch,
  ConflictException,
  ExceptionFilter,
  ForbiddenException,
  HttpException,
  HttpStatus,
  InternalServerErrorException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { PinoLoggerService } from '../logger/pino-logger.service';
import { ApiResponse, ResponseHelper } from '../response/response.helper';
import { getClientIp } from '../utils/client-ip';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  constructor(private readonly logger: PinoLoggerService) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    // HttpException 已在前面的 HttpExceptionFilter 吃掉, 这里理论上拿不到;
    // 兜底: 出现时仍按 HttpException 处理
    const isHttp = exception instanceof HttpException;
    const status = isHttp
      ? exception.getStatus()
      : HttpStatus.INTERNAL_SERVER_ERROR;

    const exceptionMessage =
      exception instanceof Error
        ? (exception.stack ?? exception.message)
        : JSON.stringify(exception);

    const logFormat = `
##############################################################################################################

Request original url: ${request.originalUrl}

Method: ${request.method}

IP: ${getClientIp(request)}

Status code: ${status}

Response: ${exceptionMessage}

##############################################################################################################
`;

    // 5xx 走 fatal (亮红/品红), 4xx 走 error (红)
    if (status >= 500) {
      this.logger.fatal(logFormat, 'AllExceptionsFilter');
    } else {
      this.logger.error(logFormat, 'AllExceptionsFilter');
    }

    // 统一响应体: { code, data, message, timestamp }
    const body: ApiResponse<null> = isHttp
      ? mapHttpExceptionToResponse(exception as HttpException)
      : ResponseHelper.serverError('服务异常, 请稍后再试');

    response.status(status).json(body);
  }
}

/**
 * 把 HttpException 子类映射到 ResponseHelper 对应快捷方法
 * - HTTP status 仍按原值返回 (axios 拦截器靠 status 区分 4xx/5xx)
 * - code 字段映射到 BizCode 业务错误码
 */
function mapHttpExceptionToResponse(exception: HttpException): ApiResponse<null> {
  const res = exception.getResponse();
  const message =
    typeof res === 'string'
      ? res
      : (res as { message?: string | string[] }).message?.toString() ?? exception.message;

  if (exception instanceof BadRequestException) {
    return ResponseHelper.badRequest(message);
  }
  if (exception instanceof UnauthorizedException) {
    return ResponseHelper.unauthorized(message);
  }
  if (exception instanceof ForbiddenException) {
    return ResponseHelper.forbidden(message);
  }
  if (exception instanceof NotFoundException) {
    return ResponseHelper.notFound(message);
  }
  if (exception instanceof ConflictException) {
    return ResponseHelper.conflict(message);
  }
  if (exception instanceof InternalServerErrorException) {
    return ResponseHelper.serverError(message);
  }
  // 其他 HttpException (如 501/502/503 等) 用 fail 通用方法, code 用 HTTP status
  return ResponseHelper.fail(exception.getStatus(), message);
}
