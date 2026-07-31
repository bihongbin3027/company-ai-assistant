/**
 * 写入 JWT 的 payload 结构。
 * sub 固定为用户唯一 ID；其余字段按需扩展。
 */
export interface JwtPayload {
  sub: string;
  username?: string;
  /** 上游公网 API 返回的原始 token，MCP 调用时透传 */
  upstreamToken?: string;
  iat?: number;
  exp?: number;
}

export interface AuthenticatedUser {
  userId: string;
  username?: string;
  upstreamToken?: string;
}
