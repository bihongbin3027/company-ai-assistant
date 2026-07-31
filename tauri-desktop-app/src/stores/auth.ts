/**
 * Auth 全局状态 (Zustand)
 *
 * 持久化: Phase 4.1 接入 tauri-plugin-store
 * 当前版本先用 localStorage 兜底, 保证浏览器调试可用。
 */
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export interface AuthState {
  token: string | null;
  userId: string | null;
  username: string | null;
  isLoggedIn: boolean;
  /** 未登录时暂存的用户输入, 登录成功自动重发 */
  pendingMessage: string | null;

  setLogin: (payload: { token: string; userId: string; username: string }) => void;
  logout: () => void;
  setPendingMessage: (msg: string | null) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      userId: null,
      username: null,
      isLoggedIn: false,
      pendingMessage: null,

      setLogin: ({ token, userId, username }) =>
        set({ token, userId, username, isLoggedIn: true }),

      logout: () =>
        set({ token: null, userId: null, username: null, isLoggedIn: false }),

      setPendingMessage: (msg) => set({ pendingMessage: msg }),
    }),
    {
      name: 'company-ai-auth',
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        token: s.token,
        userId: s.userId,
        username: s.username,
        isLoggedIn: s.isLoggedIn,
        pendingMessage: s.pendingMessage,
      }),
    },
  ),
);
