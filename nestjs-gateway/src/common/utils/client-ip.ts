/**
 * getClientIp - 提取客户端真实 IP
 *
 * 处理三种来源:
 *   1. X-Forwarded-For (上游有反代时, 第一个是真实客户端)
 *   2. socket.remoteAddress
 *   3. request.ip
 *
 * 标准化:
 *   - '::1'         → '127.0.0.1'   (IPv6 loopback → IPv4 loopback)
 *   - '::ffff:x.x.x.x' → 'x.x.x.x'  (IPv4-mapped IPv6 → IPv4)
 *   - 其他原样返回
 *
 * 注意: 需在 main.ts 设 app.set('trust proxy', true) 才能正确读 X-Forwarded-For
 */
import { Request } from 'express';

export function getClientIp(request: Request): string {
  // 1. 上游反代: X-Forwarded-For 第一个是真实客户端 IP (多个代理用逗号分隔)
  const xff = request.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.length > 0) {
    return xff.split(',')[0].trim();
  }
  if (Array.isArray(xff) && xff.length > 0 && xff[0]) {
    return xff[0].split(',')[0].trim();
  }

  // 2. socket / request.ip
  const addr = request.socket?.remoteAddress ?? request.ip ?? 'unknown';

  // 3. IPv6 → IPv4 标准化
  if (addr === '::1') return '127.0.0.1';
  if (addr.startsWith('::ffff:')) return addr.slice('::ffff:'.length);
  return addr;
}
