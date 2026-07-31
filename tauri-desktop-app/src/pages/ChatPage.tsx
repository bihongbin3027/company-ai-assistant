/**
 * ChatPage - 主界面
 *   消息持久化在 useConversationStore (localStorage)
 */
import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { useAuthStore } from '../stores/auth';
import { useConversationStore } from '../stores/conversations';
import { LoginModal } from '../components/LoginModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { MessageList } from '../components/MessageList';
import { EmptyState } from '../components/EmptyState';
import { ConversationItem } from '../components/ConversationItem';
import { Icon, type IconName } from '../components/Icon';
import { streamChat } from '../lib/sse';
import type { Message } from '../types/chat';

interface Sample {
  icon: IconName;
  title: string;
  desc: string;
}

const SAMPLE_PROMPTS: Sample[] = [
  { icon: 'user', title: '查个人资料', desc: '查一下我的资料, 看看我的领导是谁' },
  { icon: 'calendar', title: '年假制度', desc: '我们公司年假怎么算, 最多能休几天?' },
  { icon: 'wallet', title: '报销流程', desc: '出差回来怎么报销, 流程是什么?' },
  { icon: 'home', title: '远程办公', desc: '我下周想居家办公, 怎么申请?' },
];

export function ChatPage(): JSX.Element {
  const isLoggedIn = useAuthStore((s) => s.isLoggedIn);
  const username = useAuthStore((s) => s.username);
  const token = useAuthStore((s) => s.token);
  const pendingMessage = useAuthStore((s) => s.pendingMessage);
  const setPendingMessage = useAuthStore((s) => s.setPendingMessage);
  const logout = useAuthStore((s) => s.logout);

  // ===== 会话 store =====
  const conversations = useConversationStore((s) => s.conversations);
  const currentId = useConversationStore((s) => s.currentId);
  const createConversation = useConversationStore((s) => s.createConversation);
  const selectConversation = useConversationStore((s) => s.selectConversation);
  const deleteConversation = useConversationStore((s) => s.deleteConversation);
  const addMessage = useConversationStore((s) => s.addMessage);
  const updateMessage = useConversationStore((s) => s.updateMessage);

  // 当前会话的消息 (派生)
  const currentConv = conversations.find((c) => c.id === currentId) ?? null;
  const messages = currentConv?.messages ?? [];

  const [modalOpen, setModalOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  // 统一管理两类二次确认: 删除会话 / 登出
  const [pendingAction, setPendingAction] = useState<
    | { type: 'delete'; id: string; title: string }
    | { type: 'logout' }
    | null
  >(null);

  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const gatewayUrl = import.meta.env.VITE_GATEWAY_URL ?? 'http://localhost:3000';

  // 首次进入若无会话, 自动建一个
  useEffect(() => {
    if (conversations.length === 0) {
      createConversation();
    } else if (!currentId) {
      // 有会话但没选中, 选中最近一个
      selectConversation(conversations[0].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 200) + 'px';
  }, [input]);

  /** 真实发消息 + 流式渲染 */
  const sendToStream = async (text: string): Promise<void> => {
    if (!text.trim() || !token) return;
    setSending(true);
    setHint(null);

    const userMsg: Message = { id: crypto.randomUUID(), role: 'user', content: text };
    const assistantId = crypto.randomUUID();
    const assistantMsg: Message = {
      id: assistantId,
      role: 'assistant',
      content: '',
      streaming: true,
      toolCalls: [],
    };

    addMessage(userMsg);
    addMessage(assistantMsg);

    // 拿当前会话的历史 (快照)
    const history = [...messages, userMsg].map((m) => ({
      role: m.role as 'user' | 'assistant',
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
          updateMessage(assistantId, (m) => {
            if (m.role !== 'assistant') return m;
            return { ...m, content: m.content + ev.text };
          });
        } else if (ev.type === 'tool_call') {
          updateMessage(assistantId, (m) => {
            if (m.role !== 'assistant') return m;
            return {
              ...m,
              toolCalls: [
                ...m.toolCalls,
                { id: crypto.randomUUID(), name: ev.name, args: ev.args, status: 'running' },
              ],
            };
          });
        } else if (ev.type === 'tool_result') {
          updateMessage(assistantId, (m) => {
            if (m.role !== 'assistant') return m;
            const toolCalls = [...m.toolCalls];
            for (let i = toolCalls.length - 1; i >= 0; i--) {
              if (toolCalls[i].name === ev.name && toolCalls[i].status === 'running') {
                const resultStr = typeof ev.result === 'string' ? ev.result : JSON.stringify(ev.result, null, 2);
                toolCalls[i] = { ...toolCalls[i], status: 'success', result: resultStr };
                break;
              }
            }
            return { ...m, toolCalls };
          });
        } else if (ev.type === 'done') {
          updateMessage(assistantId, (m) => (m.role === 'assistant' ? { ...m, streaming: false } : m));
        } else if (ev.type === 'error') {
          updateMessage(assistantId, (m) => {
            if (m.role !== 'assistant') return m;
            return { ...m, streaming: false, content: m.content + `\n\n[错误: ${ev.message}]` };
          });
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      updateMessage(assistantId, (m) => {
        if (m.role !== 'assistant') return m;
        return { ...m, streaming: false, content: m.content + `\n\n[错误: ${message}]` };
      });
    } finally {
      setSending(false);
      abortRef.current = null;
    }
  };

  const handleSend = (text?: string): void => {
    const t = (text ?? input).trim();
    if (!t) return;
    if (!isLoggedIn) {
      setPendingMessage(t);
      setInput('');
      setHint('消息已暂存, 登录后将自动发送');
      setModalOpen(true);
      return;
    }
    setInput('');
    void sendToStream(t);
  };

  useEffect(() => {
    if (isLoggedIn && pendingMessage) {
      const t = pendingMessage;
      setPendingMessage(null);
      setHint(null);
      void sendToStream(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoggedIn]);

  const handleStop = (): void => abortRef.current?.abort();

  const handleNewConversation = (): void => {
    createConversation();
  };

  return (
    <div className="flex h-full bg-app">
      {/* ============== 侧边栏 ============== */}
      <aside
        className={clsx(
          'flex flex-col bg-sidebar border-r border-border overflow-hidden flex-shrink-0',
          'transition-[width] duration-300 ease-out-soft',
          sidebarOpen ? 'w-[280px]' : 'w-0',
        )}
      >
        {/* Logo */}
        <div className="flex items-center gap-2.5 px-5 pt-5 pb-4">
          <div className="w-8 h-8 rounded-lg bg-gradient-brand flex items-center justify-center shadow-sm">
            <Icon name="sparkles" size={18} color="white" />
          </div>
          <div>
            <div className="text-[15px] font-semibold tracking-tight text-text-primary">
              企业 AI 助手
            </div>
            <div className="text-xs text-text-muted">
              {import.meta.env.PROD ? 'v0.1.0' : 'Dev'}
            </div>
          </div>
        </div>

        {/* 新对话按钮 */}
        <div className="px-3 pb-3">
          <button
            onClick={handleNewConversation}
            className="w-full flex items-center gap-2.5 px-3.5 py-2.5 bg-elevated border border-border rounded-md text-sm font-medium text-text-primary shadow-xs transition-all duration-200 hover:bg-hover hover:shadow-sm"
          >
            <Icon name="plus" size={16} />
            <span>新对话</span>
          </button>
        </div>

        {/* 历史会话列表 */}
        <div className="flex-1 px-3 overflow-auto scrollbar-thin">
          <div className="text-[11px] font-medium tracking-wider uppercase text-text-muted px-2 pt-3 pb-1.5">
            历史会话 ({conversations.length})
          </div>
          {conversations.length === 0 ? (
            <div className="text-sm text-text-muted px-3 py-2 italic">暂无历史对话</div>
          ) : (
            <div className="flex flex-col gap-0.5 pb-2">
              {conversations.map((c) => (
                <ConversationItem
                  key={c.id}
                  conv={c}
                  active={c.id === currentId}
                  onSelect={() => selectConversation(c.id)}
                  onDelete={() => setPendingAction({ type: 'delete', id: c.id, title: c.title })}
                />
              ))}
            </div>
          )}
        </div>

        {/* 底部用户区 */}
        <div className="p-3 border-t border-border">
          {isLoggedIn ? (
            <button
              onClick={() => setPendingAction({ type: 'logout' })}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md transition-colors duration-200 hover:bg-hover"
            >
              <div className="w-8 h-8 rounded-full bg-gradient-brand text-white flex items-center justify-center font-semibold text-sm">
                {(username?.[0] ?? 'U').toUpperCase()}
              </div>
              <div className="flex-1 min-w-0 text-left">
                <div className="text-sm font-medium truncate">{username ?? '用户'}</div>
                <div className="text-xs text-text-muted">点击登出</div>
              </div>
              <Icon name="logout" size={14} style={{ color: 'var(--text-muted)' }} />
            </button>
          ) : (
            <button
              onClick={() => setModalOpen(true)}
              className="btn-brand w-full py-2.5 px-3.5 rounded-md font-medium text-sm"
            >
              登录
            </button>
          )}
        </div>
      </aside>

      {/* ============== 主区域 ============== */}
      <main className="flex-1 flex flex-col min-w-0 relative">
        {/* 顶部栏 */}
        <header className="glass-bar flex items-center justify-between px-6 py-3.5 sticky top-0 z-10">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen((v) => !v)}
              className="w-8 h-8 rounded-md flex items-center justify-center text-text-secondary transition-colors duration-200 hover:bg-hover"
            >
              <Icon name="menu" size={18} />
            </button>
            <div>
              <div className="text-sm font-semibold">{currentConv?.title ?? '企业 AI 助手'}</div>
              <div className="text-xs text-text-muted flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-success" />
                {currentConv
                  ? `${currentConv.messages.length} 条消息`
                  : 'MiniMax-M3 在线'}
              </div>
            </div>
          </div>

          <button className="w-8 h-8 rounded-md flex items-center justify-center text-text-secondary transition-colors duration-200 hover:bg-hover">
            <Icon name="settings" size={18} />
          </button>
        </header>

        {/* 消息流 */}
        <div ref={scrollRef} className="flex-1 overflow-auto flex flex-col scrollbar-thin">
          {messages.length === 0 ? (
            <EmptyState
              username={username}
              samples={SAMPLE_PROMPTS}
              onSelect={(s) => handleSend(s)}
            />
          ) : (
            <div className="max-w-[800px] w-full mx-auto px-6 pt-8 pb-6">
              <MessageList messages={messages} />
              {hint && (
                <div className="mt-4 px-3.5 py-2.5 bg-warning-soft text-warning rounded-md text-sm border border-warning/20 animate-fade-in">
                  {hint}
                </div>
              )}
            </div>
          )}
        </div>

        {/* 输入区 */}
        <div className="px-6 pt-3 pb-6 bg-gradient-to-t from-app to-app/0">
          <div
            className={clsx(
              'max-w-[800px] mx-auto bg-elevated border border-border rounded-2xl shadow-md',
              'flex items-end gap-2 pl-4 pr-3 py-3 transition-all duration-200 input-glow',
            )}
          >
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder={isLoggedIn ? '发消息, Shift+Enter 换行...' : '登录后可发送消息, 未登录将暂存...'}
              disabled={sending}
              rows={1}
              className="flex-1 resize-none max-h-[200px] py-2 text-[15px] leading-relaxed text-text-primary placeholder:text-text-muted"
            />
            {sending ? (
              <button
                onClick={handleStop}
                className="w-9 h-9 rounded-full bg-hover text-text-secondary flex items-center justify-center transition-colors duration-200 hover:bg-active"
              >
                <Icon name="square" size={14} />
              </button>
            ) : (
              <button
                onClick={() => handleSend()}
                disabled={!input.trim()}
                className={clsx(
                  'w-9 h-9 rounded-full flex items-center justify-center transition-all duration-200',
                  input.trim()
                    ? 'bg-gradient-brand text-white shadow-sm hover:-translate-y-px'
                    : 'bg-hover text-text-muted',
                )}
              >
                <Icon name="arrowUp" size={16} />
              </button>
            )}
          </div>
          <div className="text-center text-xs text-text-muted mt-2">
            AI 生成的内容仅供参考, 重要信息请核实
          </div>
        </div>
      </main>

      <LoginModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSuccess={() => setHint('登录成功, 正在发送暂存消息...')}
      />

      <ConfirmDialog
        open={pendingAction !== null}
        title={pendingAction?.type === 'delete' ? '删除会话' : '登出'}
        message={
          pendingAction?.type === 'delete'
            ? `确定要删除"${pendingAction.title}"吗? 该操作无法撤销。`
            : '登出后需要重新登录才能继续对话, 确定要登出吗?'
        }
        confirmText={pendingAction?.type === 'delete' ? '删除' : '登出'}
        cancelText="取消"
        variant={pendingAction?.type === 'delete' ? 'danger' : 'default'}
        icon={pendingAction?.type === 'delete' ? 'x' : 'logout'}
        onConfirm={() => {
          if (pendingAction?.type === 'delete') {
            deleteConversation(pendingAction.id);
          } else if (pendingAction?.type === 'logout') {
            logout();
          }
          setPendingAction(null);
        }}
        onCancel={() => setPendingAction(null)}
      />
    </div>
  );
}
