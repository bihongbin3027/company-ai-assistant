/**
 * ChatPage
 *   Phase 4.1: 登录拦截 + pendingMessage 暂存
 *   Phase 4.2: 流式渲染 + MCP 工具状态卡片
 */
import { useEffect, useRef, useState } from 'react';
import { useAuthStore } from '../stores/auth';
import { LoginModal } from '../components/LoginModal';
import { MessageList } from '../components/MessageList';
import { streamChat } from '../lib/sse';
import type { Message } from '../types/chat';

export function ChatPage(): JSX.Element {
  const isLoggedIn = useAuthStore((s) => s.isLoggedIn);
  const username = useAuthStore((s) => s.username);
  const token = useAuthStore((s) => s.token);
  const pendingMessage = useAuthStore((s) => s.pendingMessage);
  const setPendingMessage = useAuthStore((s) => s.setPendingMessage);
  const logout = useAuthStore((s) => s.logout);

  const [modalOpen, setModalOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [sending, setSending] = useState(false);
  const [hint, setHint] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const gatewayUrl = import.meta.env.VITE_GATEWAY_URL ?? 'http://localhost:3000';

  // 自动滚到底
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  /**
   * 真实发送: 调 /chat/stream, 边收边渲染。
   * text: 用户消息
   * auto: true 时不弹"已发送"提示 (用于 pendingMessage 重发场景)
   */
  const sendToStream = async (text: string): Promise<void> => {
    if (!text.trim() || !token) return;
    setSending(true);
    setHint(null);

    // 1) 把用户消息 push 进去
    const userMsg: Message = { id: crypto.randomUUID(), role: 'user', content: text };
    // 2) 占位 assistant, 用于流式追加
    const assistantId = crypto.randomUUID();
    const assistantMsg: Message = {
      id: assistantId,
      role: 'assistant',
      content: '',
      streaming: true,
      toolCalls: [],
    };
    setMessages((prev) => [...prev, userMsg, assistantMsg]);

    // 构造发给后端的消息: 包含历史 + 当前用户消息
    const history = [...messages, userMsg].map((m) => ({
      role: m.role,
      content: m.role === 'assistant' ? m.content : (m as { content: string }).content,
    }));

    abortRef.current = new AbortController();
    try {
      for await (const ev of streamChat(
        `${gatewayUrl}/chat/sse-raw`,
        { messages: history },
        token,
        abortRef.current.signal,
      )) {
        if (ev.type === 'text') {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? { ...m, content: m.content + ev.text }
                : m,
            ),
          );
        } else if (ev.type === 'tool_call') {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId && m.role === 'assistant'
                ? {
                    ...m,
                    toolCalls: [
                      ...m.toolCalls,
                      { id: crypto.randomUUID(), name: ev.name, args: ev.args, status: 'running' },
                    ],
                  }
                : m,
            ),
          );
        } else if (ev.type === 'tool_result') {
          setMessages((prev) =>
            prev.map((m) => {
              if (m.id !== assistantId || m.role !== 'assistant') return m;
              // 找到最后一条同名的 toolCall
              const toolCalls = [...m.toolCalls];
              for (let i = toolCalls.length - 1; i >= 0; i--) {
                if (toolCalls[i].name === ev.name && toolCalls[i].status === 'running') {
                  const resultStr = typeof ev.result === 'string'
                    ? ev.result
                    : JSON.stringify(ev.result, null, 2);
                  toolCalls[i] = { ...toolCalls[i], status: 'success', result: resultStr };
                  break;
                }
              }
              return { ...m, toolCalls };
            }),
          );
        } else if (ev.type === 'done') {
          setMessages((prev) =>
            prev.map((m) => (m.id === assistantId ? { ...m, streaming: false } : m)),
          );
        } else if (ev.type === 'error') {
          setMessages((prev) =>
            prev.map((m) => (m.id === assistantId ? { ...m, streaming: false, content: m.content + `\n[错误: ${ev.message}]` } : m)),
          );
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setMessages((prev) =>
        prev.map((m) => (m.id === assistantId ? { ...m, streaming: false, content: m.content + `\n[错误: ${message}]` } : m)),
      );
    } finally {
      setSending(false);
      abortRef.current = null;
    }
  };

  const onSend = (): void => {
    const text = input.trim();
    if (!text) return;

    if (!isLoggedIn) {
      setPendingMessage(text);
      setInput('');
      setHint('消息已暂存, 登录后将自动发送');
      setModalOpen(true);
      return;
    }

    setInput('');
    void sendToStream(text);
  };

  // 登录后自动重发 pendingMessage
  useEffect(() => {
    if (isLoggedIn && pendingMessage) {
      const text = pendingMessage;
      setPendingMessage(null);
      setHint('正在发送暂存的消息...');
      void sendToStream(text);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoggedIn]);

  const onStop = (): void => {
    abortRef.current?.abort();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <header style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '10px 16px', background: '#fff',
        borderBottom: '1px solid #d0d7de',
      }}>
        <span style={{ fontWeight: 600 }}>企业 AI 助手</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ color: '#656d76', fontSize: 12 }}>
            {isLoggedIn ? (username ?? '已登录') : '未登录'}
          </span>
          {isLoggedIn ? (
            <button onClick={logout} style={{ padding: '4px 12px', background: 'transparent', border: '1px solid #d0d7de', borderRadius: 4 }}>
              登出
            </button>
          ) : (
            <button onClick={() => setModalOpen(true)} style={{ padding: '4px 12px', background: '#0969da', color: '#fff', border: 'none', borderRadius: 4 }}>
              登录
            </button>
          )}
        </div>
      </header>

      <main ref={scrollRef} style={{ flex: 1, padding: 16, overflow: 'auto', background: '#f6f8fa' }}>
        {!isLoggedIn && messages.length === 0 && (
          <div style={{ textAlign: 'center', color: '#656d76', padding: 32 }}>
            <p>请先登录后开始对话</p>
            <button
              onClick={() => setModalOpen(true)}
              style={{ marginTop: 12, padding: '8px 16px', background: '#0969da', color: '#fff', border: 'none', borderRadius: 6 }}
            >
              立即登录
            </button>
          </div>
        )}
        {hint && (
          <div style={{ padding: 8, background: '#fff8c5', color: '#7d4e00', borderRadius: 6, fontSize: 12, marginBottom: 8 }}>
            {hint}
          </div>
        )}
        <MessageList messages={messages} />
      </main>

      <footer style={{
        display: 'flex', gap: 8, padding: 12,
        background: '#fff', borderTop: '1px solid #d0d7de',
      }}>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && onSend()}
          placeholder={isLoggedIn ? '输入消息, Enter 发送, Shift+Enter 换行' : '未登录, 消息将暂存到登录后发送'}
          disabled={sending}
          style={{
            flex: 1, padding: 10, fontSize: 14,
            border: '1px solid #d0d7de', borderRadius: 6,
          }}
        />
        {sending ? (
          <button onClick={onStop} style={{ padding: '0 20px', background: '#cf222e', color: '#fff', border: 'none', borderRadius: 6 }}>
            停止
          </button>
        ) : (
          <button
            onClick={onSend}
            disabled={!input.trim()}
            style={{ padding: '0 20px', background: '#0969da', color: '#fff', border: 'none', borderRadius: 6 }}
          >
            发送
          </button>
        )}
      </footer>

      <LoginModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSuccess={() => {
          setHint('登录成功, 正在发送暂存消息...');
        }}
      />
    </div>
  );
}
