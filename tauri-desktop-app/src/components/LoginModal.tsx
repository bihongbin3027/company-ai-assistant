/**
 * LoginModal - 登录弹窗 (Tailwind)
 *   风格: 毛玻璃背景, 渐变品牌, 平滑进入
 */
import { useEffect, useState } from 'react';
import { http } from '../api/client';
import { useAuthStore } from '../stores/auth';
import { Icon } from './Icon';

interface LoginModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function LoginModal({ open, onClose, onSuccess }: LoginModalProps): JSX.Element | null {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const setLogin = useAuthStore((s) => s.setLogin);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent): void => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const onSubmit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      // 统一响应体: { code, data: { access_token, user }, message, timestamp }
      const { data } = await http.post<{
        code: number;
        data: { access_token: string; user: { id: string; username: string } } | null;
        message: string;
        timestamp: number;
      }>('/auth/login', { username, password });

      if (data.code !== 200 || !data.data) {
        throw new Error(data.message || '登录失败, 请稍后再试');
      }

      setLogin({
        token: data.data.access_token,
        userId: data.data.user.id,
        username: data.data.user.username,
      });
      onSuccess();
      onClose();
    } catch (err: any) {
      // 兼容 axios 抛错 (HttpExceptionFilter 包成 { code, data, message, timestamp })
      // 和上面手动抛的 Error
      setError(err?.response?.data?.message ?? err?.message ?? '登录失败, 请稍后再试');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[100] bg-text-primary/50 backdrop-blur-md flex items-center justify-center animate-fade-in"
    >
      <form
        onSubmit={onSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-[400px] p-8 bg-elevated rounded-2xl shadow-xl relative animate-fade-in"
      >
        {/* 关闭按钮 - 卡片右上角内侧 */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3 right-3 w-8 h-8 rounded-full bg-elevated border border-border shadow-sm flex items-center justify-center text-text-muted transition-all duration-200 hover:bg-hover hover:text-text-primary"
        >
          <Icon name="x" size={14} />
        </button>

        {/* 头部 Logo + 标题 */}
        <div className="flex flex-col items-center mb-7">
          <div className="w-12 h-12 rounded-[14px] bg-gradient-brand flex items-center justify-center shadow-md mb-4">
            <Icon name="sparkles" size={24} color="white" />
          </div>
          <h2 className="text-xl font-semibold tracking-tight mb-1">欢迎回来</h2>
          <p className="text-sm text-text-muted">登录以开始对话</p>
        </div>

        {/* 表单 */}
        <div className="flex flex-col gap-3">
          <input
            type="text"
            placeholder="账号"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoFocus
            className="px-3.5 py-3 border border-border rounded-md text-sm bg-app transition-all duration-200 outline-none focus:border-primary focus:bg-elevated focus:shadow-[0_0_0_4px_theme(colors.primary.soft)]"
          />
          <input
            type="password"
            placeholder="密码"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="px-3.5 py-3 border border-border rounded-md text-sm bg-app transition-all duration-200 outline-none focus:border-primary focus:bg-elevated focus:shadow-[0_0_0_4px_theme(colors.primary.soft)]"
          />

          {error && (
            <div className="px-3 py-2 bg-danger-soft text-danger rounded-sm text-sm border border-danger/20 animate-fade-in">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="mt-2 btn-brand py-3 px-4 rounded-md text-sm font-medium flex items-center justify-center gap-2"
          >
            {loading && <span className="inline-flex animate-spin-slow"><Icon name="loader" size={14} color="white" /></span>}
            {loading ? '登录中...' : '登录'}
          </button>
        </div>

        <p className="text-center text-xs text-text-muted mt-5">
          按 ESC 取消
        </p>
      </form>
    </div>
  );
}
