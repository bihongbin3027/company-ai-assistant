/**
 * HttpExceptionFilter - HTTP 异常过滤器
 *   - 只捕获 HttpException (BadRequestException / UnauthorizedException / NotFoundException / ...)
 *   - 同 AllExceptionsFilter 一样的日志格式
 *   - 4xx 走 warn (黄), 5xx 走 error (红)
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
  InternalServerErrorException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { PinoLoggerService } from '../logger/pino-logger.service';
import { ApiResponse, ResponseHelper } from '../response/response.helper';
import { getClientIp } from '../utils/client-ip';

@Catch(HttpException)
export class HttpExceptionFilter implements ExceptionFilter {
  constructor(private readonly logger: PinoLoggerService) {}

  catch(exception: HttpException, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const status = exception.getStatus();
    const res = exception.getResponse();
    const message =
      typeof res === 'string'
        ? res
        : (res as { message?: string | string[] }).message?.toString() ?? exception.message;

    const logFormat = `
##############################################################################################################

Request original url: ${request.originalUrl}

Method: ${request.method}

IP: ${getClientIp(request)}

Status code: ${status}

Response: ${message}

##############################################################################################################
`;

    if (status >= 500) {
      this.logger.error(logFormat, 'HttpExceptionFilter');
    } else {
      this.logger.warn(logFormat, 'HttpExceptionFilter');
    }

    // 统一响应体: { code, data, message, timestamp }
    const body: ApiResponse<null> = mapHttpExceptionToResponse(exception, message);
    response.status(status).json(body);
  }
}

/**
 * 把 HttpException 子类映射到 ResponseHelper 对应快捷方法
 * - HTTP status 仍按原值返回 (axios 拦截器靠 status 区分 4xx/5xx)
 * - code 字段映射到 BizCode 业务错误码
 */
function mapHttpExceptionToResponse(
  exception: HttpException,
  message: string,
): ApiResponse<null> {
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
