import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import axios, { AxiosError } from 'axios';
import { JwtPayload } from '../common/interfaces/jwt-payload.interface';
import { PinoLoggerService } from '../common/logger/pino-logger.service';
import { ResponseHelper, ApiResponse } from '../common/response/response.helper';

export interface LoginResult {
  access_token: string;
  user: {
    id: string;
    username: string;
    [k: string]: unknown;
  };
}

/**
 * AuthService 负责:
 *   1. 调公网登录 API 验证账号 (login)
 *   2. 拿到 upstreamToken 后, 用本地 JWT 签发给前端 (issueJwt)
 *
 * Tauri 不直接连公网 API, 走这里代理, 避免跨域和凭据泄露。
 */
@Injectable()
export class AuthService {
  constructor(
    private readonly logger: PinoLoggerService,
    private readonly config: ConfigService,
    private readonly jwt: JwtService,
  ) {}

  async login(userName: string, password: string): Promise<ApiResponse<LoginResult>> {
    const baseUrl = this.config.get<string>('PUBLIC_AUTH_API_BASE_URL');
    const loginPath = this.config.get<string>('PUBLIC_AUTH_LOGIN_PATH', '/basic/login');

    if (!baseUrl) {
      throw new UnauthorizedException('PUBLIC_AUTH_API_BASE_URL 未配置');
    }

    try {
      const form = new URLSearchParams({ userName, password });
      const { data } = await axios.post(
        `${baseUrl}${loginPath}`,
        form.toString(),
        {
          timeout: 10_000,
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
            'Owt-Platform': 'manage',
            'X-Requested-With': 'XMLHttpRequest',
            Accept: 'application/json, text/plain, */*',
            Origin: 'http://localhost:3000',
            Referer: 'http://localhost:3000/',
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36',
          },
        },
      );

      // 兼容公网 API 返回结构: { token, resultObj }
      const upstreamToken: string = data.token
      const user = JSON.parse(data.resultObj || '{}');

      if (!upstreamToken || !user?.id) {
        this.logger.warn('公网登录 API 返回结构异常', JSON.stringify(data));
        throw new UnauthorizedException('登录失败, 请检查账号密码');
      }

      const access_token = this.issueJwt({
        sub: String(user.id),
        username: user.cname,
        upstreamToken,
      });

      // 统一响应体: { code: 200, data: { access_token, user }, message, timestamp }
      return ResponseHelper.ok(
        {
          access_token,
          user: {
            id: String(user.id),
            username: user.cname ?? userName,
            ...user,
          },
        },
        '登录成功',
      );
    } catch (err) {
      if (err instanceof AxiosError) {
        const status = err.response?.status;
        const body = err.response?.data;
        this.logger.warn(`公网登录失败: ${status} ${err.message} body=${JSON.stringify(body)}`);
        if (status === 401 || status === 403) {
          throw new UnauthorizedException('账号或密码错误');
        }
        throw new UnauthorizedException(`登录服务暂时不可用 (${status})`);
      }
      throw err;
    }
  }

  private issueJwt(payload: Omit<JwtPayload, 'iat' | 'exp'>): string {
    return this.jwt.sign(payload, {
      expiresIn: this.config.get<string>('JWT_EXPIRES_IN', '7d'),
    });
  }
}
