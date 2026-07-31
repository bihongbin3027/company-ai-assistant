/**
 * ResponseHelper - 统一响应体工具类
 *
 * 统一格式:
 *   {
 *     code:      number,        // 200 = 成功, 其他 = 业务错误码
 *     data:      T | null,      // 业务数据, 成功时填, 失败时 null
 *     message:   string,        // 给前端看的提示
 *     timestamp: number,        // Unix 毫秒
 *   }
 *
 * 用法:
 *   // Service 层主动包装
 *   return ResponseHelper.ok(user);
 *   return ResponseHelper.fail(1001, '用户名已存在');
 *
 *   // 快捷错误
 *   return ResponseHelper.unauthorized();
 *   return ResponseHelper.notFound('订单不存在');
 */
export interface ApiResponse<T = unknown> {
  code: number;
  data: T | null;
  message: string;
  timestamp: number;
}

/** 业务错误码常量 (HTTP 错误码仍走 ExceptionFilter, 不在这用) */
export const BizCode = {
  SUCCESS: 200,
  // 1xxx - 通用
  PARAMS_INVALID: 1001,
  // 2xxx - 用户 / 认证
  USER_NOT_FOUND: 2001,
  PASSWORD_WRONG: 2002,
  TOKEN_EXPIRED: 2003,
  TOKEN_INVALID: 2004,
  // 3xxx - 业务资源
  RESOURCE_NOT_FOUND: 3001,
  RESOURCE_CONFLICT: 3002,
  // 5xxx - 服务降级
  UPSTREAM_ERROR: 5001,
  LLM_ERROR: 5002,
  MCP_ERROR: 5003,
} as const;

export class ResponseHelper {
  /** 成功响应, code 固定 200 */
  static ok<T>(data: T, message = 'success'): ApiResponse<T> {
    return {
      code: BizCode.SUCCESS,
      data,
      message,
      timestamp: Date.now(),
    };
  }

  /** 通用失败 */
  static fail<T = null>(code: number, message: string, data: T = null as T): ApiResponse<T> {
    return {
      code,
      data,
      message,
      timestamp: Date.now(),
    };
  }

  // ---------- 常用业务错误快捷方法 ----------

  static unauthorized<T = null>(message = '未登录或登录已过期'): ApiResponse<T> {
    return ResponseHelper.fail(BizCode.TOKEN_EXPIRED, message);
  }

  static forbidden<T = null>(message = '无权访问该资源'): ApiResponse<T> {
    return ResponseHelper.fail(BizCode.TOKEN_INVALID, message);
  }

  static notFound<T = null>(message = '资源不存在'): ApiResponse<T> {
    return ResponseHelper.fail(BizCode.RESOURCE_NOT_FOUND, message);
  }

  static badRequest<T = null>(message = '请求参数错误'): ApiResponse<T> {
    return ResponseHelper.fail(BizCode.PARAMS_INVALID, message);
  }

  static conflict<T = null>(message = '资源冲突'): ApiResponse<T> {
    return ResponseHelper.fail(BizCode.RESOURCE_CONFLICT, message);
  }

  static serverError<T = null>(message = '服务异常, 请稍后再试'): ApiResponse<T> {
    return ResponseHelper.fail(BizCode.UPSTREAM_ERROR, message);
  }
}
