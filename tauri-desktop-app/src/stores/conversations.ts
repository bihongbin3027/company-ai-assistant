/**
 * Conversations - 历史会话管理
 * 持久化: localStorage (Zustand persist) - dev / Tauri WebView 都通用
 * 生产可换 tauri-plugin-store
 */
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { Conversation, Message } from '../types/chat';

const MAX_TITLE_LEN = 30;

interface ConversationState {
  conversations: Conversation[];
  currentId: string | null;

  /** 创建空会话并切到它, 返回新 id */
  createConversation: () => string;
  /** 切换当前会话 (不会自动创建) */
  selectConversation: (id: string) => void;
  /** 删除会话; 删完如果删的就是 current, 自动 fallback 到最近一个或 null */
  deleteConversation: (id: string) => void;
  /** 改标题 */
  renameConversation: (id: string, title: string) => void;

  /** 往当前会话追加一条消息; 若当前无会话则自动创建 */
  addMessage: (msg: Message) => void;
  /** 更新当前会话某条消息 (按 id 匹配) */
  updateMessage: (id: string, updater: (m: Message) => Message) => void;
  /** 清空当前会话消息 (保留会话本身) */
  clearCurrent: () => void;

  /** 工具: 取当前会话 */
  getCurrent: () => Conversation | null;
}

const ensureCurrent = (state: ConversationState): string => {
  if (state.currentId && state.conversations.some((c) => c.id === state.currentId)) {
    return state.currentId;
  }
  const id = crypto.randomUUID();
  return id;
};

export const useConversationStore = create<ConversationState>()(
  persist(
    (set, get) => ({
      conversations: [],
      currentId: null,

      createConversation: () => {
        const id = crypto.randomUUID();
        const now = Date.now();
        const conv: Conversation = {
          id,
          title: '新对话',
          messages: [],
          createdAt: now,
          updatedAt: now,
        };
        set((s) => ({
          conversations: [conv, ...s.conversations],
          currentId: id,
        }));
        return id;
      },

      selectConversation: (id) => {
        if (get().conversations.some((c) => c.id === id)) {
          set({ currentId: id });
        }
      },

      deleteConversation: (id) => {
        set((s) => {
          const remaining = s.conversations.filter((c) => c.id !== id);
          let nextCurrent = s.currentId;
          if (s.currentId === id) {
            nextCurrent = remaining[0]?.id ?? null;
          }
          return { conversations: remaining, currentId: nextCurrent };
        });
      },

      renameConversation: (id, title) => {
        set((s) => ({
          conversations: s.conversations.map((c) =>
            c.id === id ? { ...c, title, updatedAt: Date.now() } : c,
          ),
        }));
      },

      addMessage: (msg) => {
        set((s) => {
          let currentId = s.currentId;
          let conversations = s.conversations;

          // 没有当前会话: 自动建一个
          if (!currentId || !conversations.some((c) => c.id === currentId)) {
            currentId = ensureCurrent(s);
            const now = Date.now();
            const conv: Conversation = {
              id: currentId,
              title: '新对话',
              messages: [msg],
              createdAt: now,
              updatedAt: now,
            };
            conversations = [conv, ...conversations];
            // 自动标题: 取首条用户消息前 30 字
            if (msg.role === 'user') {
              conv.title = msg.content.slice(0, MAX_TITLE_LEN) + (msg.content.length > MAX_TITLE_LEN ? '...' : '');
            }
            return { conversations, currentId };
          }

          // 找到当前会话并追加
          conversations = conversations.map((c) => {
            if (c.id !== currentId) return c;
            const messages = [...c.messages, msg];
            let title = c.title;
            // 第一次发用户消息时自动用前 30 字做标题
            if (c.title === '新对话' && msg.role === 'user' && !c.messages.some((m) => m.role === 'user')) {
              title = msg.content.slice(0, MAX_TITLE_LEN) + (msg.content.length > MAX_TITLE_LEN ? '...' : '');
            }
            return { ...c, messages, title, updatedAt: Date.now() };
          });
          return { conversations, currentId };
        });
      },

      updateMessage: (id, updater) => {
        set((s) => {
          if (!s.currentId) return s;
          return {
            conversations: s.conversations.map((c) => {
              if (c.id !== s.currentId) return c;
              return {
                ...c,
                updatedAt: Date.now(),
                messages: c.messages.map((m) => (m.id === id ? updater(m) : m)),
              };
            }),
          };
        });
      },

      clearCurrent: () => {
        set((s) => {
          if (!s.currentId) return s;
          return {
            conversations: s.conversations.map((c) =>
              c.id === s.currentId ? { ...c, messages: [], updatedAt: Date.now() } : c,
            ),
          };
        });
      },

      getCurrent: () => {
        const s = get();
        return s.conversations.find((c) => c.id === s.currentId) ?? null;
      },
    }),
    {
      name: 'company-ai-conversations',
      storage: createJSONStorage(() => localStorage),
      // 持久化前清掉 streaming=true 的中间态 (避免恢复后还在"输入中")
      partialize: (s) => ({
        conversations: s.conversations.map((c) => ({
          ...c,
          messages: c.messages.map((m) =>
            m.role === 'assistant' ? { ...m, streaming: false } : m,
          ),
        })),
        currentId: s.currentId,
      }),
    },
  ),
);
