import { useState } from 'react';
import { http } from '../api/client';
import { useAuthStore } from '../stores/auth';

interface LoginModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

/**
 * 登录弹窗 - 调 NestJS /auth/login, 成功后写 store 并通知父组件。
 * onSuccess 由父组件用来触发 pendingMessage 重发。
 */
export function LoginModal({ open, onClose, onSuccess }: LoginModalProps): JSX.Element | null {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const setLogin = useAuthStore((s) => s.setLogin);

  if (!open) return null;

  const onSubmit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const form = new URLSearchParams({ username, password });
      const { data } = await http.post<{
        access_token: string;
        user: { id: string; username: string };
      }>(
        '/auth/login',
        form.toString(),
        {
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        },
      );
      setLogin({
        token: data.access_token,
        userId: data.user.id,
        username: data.user.username,
      });
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err?.response?.data?.message ?? '登录失败, 请稍后再试');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed', inset: 0,
        background: 'rgba(0,0,0,0.45)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        zIndex: 100,
      }}
      onClick={onClose}
    >
      <form
        onSubmit={onSubmit}
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 340, padding: 24,
          background: '#fff', borderRadius: 8,
          boxShadow: '0 8px 24px rgba(0,0,0,0.18)',
        }}
      >
        <h2 style={{ marginBottom: 16 }}>登录企业 AI 助手</h2>
        <input
          type="text"
          placeholder="账号"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoFocus
          style={{ width: '100%', padding: 10, marginBottom: 10, border: '1px solid #d0d7de', borderRadius: 6, fontSize: 14 }}
        />
        <input
          type="password"
          placeholder="密码"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          style={{ width: '100%', padding: 10, marginBottom: 12, border: '1px solid #d0d7de', borderRadius: 6, fontSize: 14 }}
        />
        {error && <div style={{ color: '#cf222e', marginBottom: 8, fontSize: 12 }}>{error}</div>}
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            onClick={onClose}
            style={{ flex: 1, padding: 10, background: '#f6f8fa', border: '1px solid #d0d7de', borderRadius: 6 }}
          >
            取消
          </button>
          <button
            type="submit"
            disabled={loading}
            style={{ flex: 1, padding: 10, background: '#0969da', color: '#fff', border: 'none', borderRadius: 6 }}
          >
            {loading ? '登录中...' : '登录'}
          </button>
        </div>
      </form>
    </div>
  );
}
