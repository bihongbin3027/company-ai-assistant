/**
 * MessageList - 消息流渲染 (Tailwind)
 *   风格: 左头像 + 内容 (assistant) | 右气泡 (user)
 *   工具调用: 折叠卡片, 状态色左边框
 */
import { useState } from 'react';
import clsx from 'clsx';
import type { Message, ToolCallBlock } from '../types/chat';
import { Icon } from './Icon';

interface Props {
  messages: Message[];
}

type StatusPalette = {
  bg: string;
  border: string;
  text: string;
  label: string;
  icon: 'check' | 'loader' | 'x' | 'wrench';
};

const STATUS_PALETTE: Record<ToolCallBlock['status'], StatusPalette> = {
  pending:  { bg: 'bg-elevated',    border: 'border-border',  text: 'text-text-muted',   label: '准备调用...',     icon: 'wrench' },
  running:  { bg: 'bg-elevated',    border: 'border-primary', text: 'text-primary',     label: '正在调用',        icon: 'loader' },
  success:  { bg: 'bg-success-soft', border: 'border-success', text: 'text-success',    label: '调用成功',        icon: 'check' },
  error:    { bg: 'bg-danger-soft',  border: 'border-danger',  text: 'text-danger',     label: '调用失败',        icon: 'x' },
};

function ToolCallCard({ block }: { block: ToolCallBlock }): JSX.Element {
  const [open, setOpen] = useState(false);
  const p = STATUS_PALETTE[block.status];
  const label = p.label === '正在调用' || p.label === '调用成功' || p.label === '调用失败'
    ? `${p.label} ${block.name}`
    : p.label;

  return (
    <div
      className={clsx(
        'my-3 rounded-md overflow-hidden border-l-[3px] border-y border-r animate-fade-in',
        p.bg,
        p.border,
        p.border,
      )}
    >
      <button
        onClick={() => setOpen((v) => !v)}
        className={clsx('w-full px-3.5 py-2.5 flex items-center gap-2.5 text-sm', p.text)}
      >
        <span className={clsx('inline-flex', block.status === 'running' && 'animate-spin-slow')}>
          <Icon name={p.icon} size={14} />
        </span>
        <span className="flex-1 text-left font-medium">{label}</span>
        <span
          className={clsx(
            'inline-flex transition-transform duration-200',
            open ? 'rotate-90' : 'rotate-0',
          )}
        >
          <Icon name="chevronRight" size={14} />
        </span>
      </button>

      {open && (
        <div className="px-3.5 pb-3 pl-[38px] text-xs">
          {Object.keys(block.args).length > 0 && (
            <div className="text-text-muted mb-1.5">
              <span className="font-medium">参数:</span>{' '}
              <code className="font-mono">{JSON.stringify(block.args)}</code>
            </div>
          )}
          {block.result && (
            <pre className="m-0 p-2.5 bg-black/[0.04] rounded-sm whitespace-pre-wrap break-words max-h-60 overflow-auto font-mono text-xs text-text-secondary">
              {block.result}
            </pre>
          )}
        </div>
      )}
    </div>
  );
}

function TypingDots(): JSX.Element {
  return (
    <span className="inline-flex gap-[3px] py-1">
      <span className="w-1.5 h-1.5 rounded-full bg-text-muted animate-typing" />
      <span className="w-1.5 h-1.5 rounded-full bg-text-muted animate-typing-delay-1" />
      <span className="w-1.5 h-1.5 rounded-full bg-text-muted animate-typing-delay-2" />
    </span>
  );
}

function MessageItem({ m }: { m: Message }): JSX.Element {
  if (m.role === 'user') {
    return (
      <div className="flex justify-end mb-6 animate-fade-in">
        <div className="max-w-[75%] px-4 py-2.5 bg-gradient-brand text-white rounded-xl rounded-br-sm text-[15px] leading-relaxed whitespace-pre-wrap break-words shadow-sm">
          {m.content}
        </div>
      </div>
    );
  }

  return (
    <div className="flex gap-3 mb-6 animate-fade-in">
      <div className="w-8 h-8 rounded-md bg-gradient-brand text-white flex items-center justify-center flex-shrink-0 shadow-xs">
        <Icon name="sparkles" size={16} />
      </div>

      <div className="flex-1 min-w-0">
        {m.toolCalls.map((tc) => <ToolCallCard key={tc.id} block={tc} />)}

        {m.streaming && !m.content ? (
          <TypingDots />
        ) : m.content ? (
          <div className="text-[15px] leading-[1.7] text-text-primary whitespace-pre-wrap break-words">
            {m.content}
            {m.streaming && (
              <span className="inline-block w-1.5 h-4 bg-primary ml-0.5 align-text-bottom animate-pulse-slow rounded-sm" />
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function MessageList({ messages }: Props): JSX.Element {
  return (
    <div>
      {messages.map((m) => <MessageItem key={m.id} m={m} />)}
    </div>
  );
}
