/**
 * Axios 客户端 - 统一带 Bearer Token
 *
 * 关键点:
 *   - request 拦截器: 从 auth store 读 token, 自动塞 Authorization 头
 *   - response 拦截器: 401 触发登出 (回登录页)
 *   - baseURL 通过 VITE_GATEWAY_URL 配置, 默认 http://localhost:3000
 */
import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { useAuthStore } from '../stores/auth';

export const http = axios.create({
  baseURL: import.meta.env.VITE_GATEWAY_URL ?? 'http://localhost:3000',
  timeout: 60_000,
});

http.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = useAuthStore.getState().token;
  if (token) {
    config.headers.set('Authorization', `Bearer ${token}`);
  }
  return config;
});

http.interceptors.response.use(
  (resp) => resp,
  (err: AxiosError) => {
    if (err.response?.status === 401) {
      // 强制清空登录态, App.tsx 自动切回 LoginPage
      useAuthStore.getState().logout();
    }
    return Promise.reject(err);
  },
);
