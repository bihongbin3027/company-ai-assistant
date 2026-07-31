import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { AuthService, LoginResult } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthenticatedUser } from '../common/interfaces/jwt-payload.interface';
import { ApiResponse, ResponseHelper } from '../common/response/response.helper';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  /**
   * 公开接口: 登录代理
   * Tauri -> /auth/login -> 公网 API -> 签发内部 JWT -> 返回 Tauri
   * 统一响应体: { code: 200, data: { access_token, user }, message, timestamp }
   */
  @Post('login')
  async login(@Body() dto: LoginDto): Promise<ApiResponse<LoginResult>> {
    return this.auth.login(dto.username, dto.password);
  }

  /**
   * 受保护接口: 当前用户信息
   * 供 Tauri 启动时校验 token 是否还有效
   */
  @UseGuards(JwtAuthGuard)
  @Get('me')
  me(@CurrentUser() user: AuthenticatedUser): ApiResponse<AuthenticatedUser> {
    return ResponseHelper.ok(user);
  }
}
